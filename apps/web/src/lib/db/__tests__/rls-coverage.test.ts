import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * RLS の不変条件: `schema.ts` が宣言するすべてのテーブルは、
 * `drizzle/supabase/rls_policies.sql` で RLS が有効化されている。
 *
 * Supabase は `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES
 * TO anon, authenticated, service_role` を既定で持つ。つまり新しいテーブルは
 * 作られた瞬間から publishable key だけで PostgREST（`/rest/v1/<table>`）越しに
 * 読み書きできる状態で生まれる。RLS を有効化するまで閉じない。
 *
 * この不変条件が破れると、たとえば `user_roles` のように「管理者かどうか」を
 * 決めるだけの表が全公開になり、一般ユーザーが自分に admin 行を INSERT できる。
 * 実際に 2026-09 の監査でこの状態だった（ローカルの Supabase に対して
 * `GET /rest/v1/user_roles` が匿名で 200 + 全行を返し、`SET ROLE authenticated`
 * での admin 行 INSERT も通ることを実測で確認した）。
 *
 * アプリ自身のクエリは Drizzle の直 DB 接続で RLS をバイパスするため、
 * この穴は画面を触っても一切気づけない。だから静的に検査する。
 *
 * 有効化の宣言だけを見て、ポリシーの中身までは見ない。「何を許すか」は
 * テーブルごとの判断だが、「RLS を有効にし忘れない」は例外のない規約のため。
 */
const DB_DIR = dirname(dirname(fileURLToPath(import.meta.url)));
const WEB_ROOT = join(DB_DIR, "..", "..", "..");

const SCHEMA_SQL = readFileSync(join(DB_DIR, "schema.ts"), "utf8");
const RLS_SQL = readFileSync(
  join(WEB_ROOT, "drizzle", "supabase", "rls_policies.sql"),
  "utf8",
);
const GRANTS_SQL = readFileSync(
  join(WEB_ROOT, "drizzle", "supabase", "foreign_keys_and_grants.sql"),
  "utf8",
);
const STORAGE_SQL = readFileSync(
  join(WEB_ROOT, "drizzle", "supabase", "storage_setup.sql"),
  "utf8",
);

/**
 * クライアントロールに書き込みを許してよい表。
 *
 * ここに無い表への INSERT / UPDATE / DELETE は、サーバー（Drizzle の直 DB 接続）
 * だけが行う。特に challenge_results / challenge_best_scores を足してはいけない
 * — own-row の RLS は「誰の行か」しか見ず「スコアが正しいか」は見ないため、
 * 書き込みを許した時点でリーダーボードと昇級判定の入力が publishable key だけで
 * 捏造できるようになる（2026-09 の監査で実際にこの状態だった）。
 *
 * profiles も足してはいけない。行に banned_at / deleted_at / username のような
 * サーバだけが決める列が同居しており、own-row の RLS では列を区別できないため、
 * 書き込みを許すと BAN の自己解除や検証を通らない username が作れる
 * （2026-09 の監査で実際にこの状態だった）。登録・編集は Server Action が行う。
 */
const CLIENT_WRITABLE_TABLES: readonly string[] = [
  // 以前は章の読了マーク（learn_chapter_reads）があったが、レッスンの完了
  // （サーバーの Server Action だけが書く）へ畳んで空になった
];

const WRITE_PRIVILEGES = ["INSERT", "UPDATE", "DELETE"] as const;

/**
 * クライアントロールに読み取りを許してよい表。
 *
 * web もアプリも表を直接読まない（supabase-js は認証と Storage だけ）。読み取りは
 * すべてサーバーの直 DB 接続が行い、他の利用者に見せる列もサーバーのクエリが
 * 選んで返す。本番の Data API も無効にしてある。以前は本人の行を読む権限と
 * ポリシーを 6 表に、公開済みのお知らせを読む権限を anon に付けていたが、どの
 * クライアントも使っていなかったので外した（2026-12 の監査）。
 *
 * RLS は行を絞れても列を絞れない。足すなら、その表のどの列を誰に見せてよいかを
 * 決めてからにする。profiles を足してはいけない。以前は全行を読めるポリシーと
 * anon への SELECT があり、全利用者の id・SNS・banned_at・hidden_from_leaderboard
 * が列挙でき、公開プロフィールが隠す BAN 中の利用者まで見えた（2026-11 の監査）。
 */
const CLIENT_READABLE_TABLES: readonly string[] = [];

/** クライアントロール（PUBLIC を含む）を相手にした GRANT 文。書式の揺れを拾うため緩く見る */
const ANY_CLIENT_GRANT =
  /^\s*GRANT\b[^;]*\bTO\b[^;]*\b(anon|authenticated|public)\b[^;]*;/gim;

/** 拒否だけのポリシー（`USING (false)`、WITH CHECK 無し）の本体 */
const DENY_ALL_BODY = /^\s*USING\s*\(\s*false\s*\)\s*$/i;

/** `GRANT ... ON TABLE public.<name> TO ...` のうち、クライアントロールへ SELECT を付けた表 */
function clientReadableTables(sql: string): string[] {
  return [
    ...sql.matchAll(
      /^GRANT\s+([A-Z, ]+?)\s+ON TABLE public\.([a-z0-9_]+)\s+TO\s+([a-z, ]+);/gm,
    ),
  ]
    .filter(
      (match) =>
        match[1]!.includes("SELECT") &&
        /\b(anon|authenticated)\b/.test(match[3]!),
    )
    .map((match) => match[2]!);
}

/** `CREATE POLICY "<名前>" ON <表> <本体>;` を集める */
function policies(
  sql: string,
): { readonly name: string; readonly table: string; readonly body: string }[] {
  return [
    ...sql.matchAll(
      /CREATE POLICY\s+"([^"]+)"\s+ON\s+"?([a-z0-9_]+)"?([\s\S]*?);/gi,
    ),
  ].map((match) => ({ name: match[1]!, table: match[2]!, body: match[3]! }));
}

/** `pgTable("name", ...)` の第 1 引数を集める */
function declaredTables(source: string): string[] {
  return [...source.matchAll(/pgTable\(\s*"([a-z0-9_]+)"/g)].map(
    (match) => match[1]!,
  );
}

/** `ALTER TABLE "name" ENABLE ROW LEVEL SECURITY` の対象を集める */
function rlsEnabledTables(sql: string): Set<string> {
  return new Set(
    [
      ...sql.matchAll(
        /ALTER TABLE\s+"([a-z0-9_]+)"\s+ENABLE ROW LEVEL SECURITY/gi,
      ),
    ].map((match) => match[1]!),
  );
}

describe("RLS coverage", () => {
  const tables = declaredTables(SCHEMA_SQL);
  const enabled = rlsEnabledTables(RLS_SQL);

  it("schema.ts からテーブルを抽出できている", () => {
    // 正規表現が壊れて 0 件になると、以下の検査が素通りしてしまう
    expect(tables.length).toBeGreaterThan(0);
    expect(tables).toContain("user_roles");
  });

  it.each(tables)("%s は RLS が有効化されている", (table) => {
    expect(enabled).toContain(table);
  });

  /**
   * GRANT 文を消しても権限は減らない。Supabase の既定権限が全表に全権限を
   * 付けているため、先に REVOKE していない限り GRANT 文は註釈にすぎない。
   * この一括 REVOKE が消えると、以下の検査も含めて全部が無意味になる。
   */
  it("クライアントロールの既定権限を一括 REVOKE している", () => {
    expect(GRANTS_SQL).toMatch(/REVOKE ALL ON %s FROM anon, authenticated/);
  });

  /**
   * 一括 REVOKE はいま在る表にしか効かない。既定の権限が残っていると、新しい表・
   * 関数はこのファイルが流れるまで（関数は REVOKE の対象外なのでその後も）
   * クライアントロールに開いたまま生まれる。関数の PUBLIC への EXECUTE は
   * 全スキーマ共通の既定から外さないと消えない（2026-12 の監査）。
   */
  it.each([
    /ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public\s+REVOKE ALL ON TABLES FROM anon, authenticated;/,
    /ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public\s+REVOKE ALL ON SEQUENCES FROM anon, authenticated;/,
    /ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public\s+REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;/,
    /ALTER DEFAULT PRIVILEGES FOR ROLE postgres\s+REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;/,
  ])("既定の権限からクライアントロールを外している: %s", (statement) => {
    expect(GRANTS_SQL).toMatch(statement);
  });

  it.each(WRITE_PRIVILEGES)(
    "%s を許可しているのは許可リストの表だけ",
    (privilege) => {
      const granted = [
        ...GRANTS_SQL.matchAll(
          /^GRANT\s+([A-Z, ]+?)\s+ON TABLE public\.([a-z0-9_]+)\s+TO\s+([a-z, ]+);/gm,
        ),
      ]
        .filter(
          (match) =>
            match[1]!.includes(privilege) &&
            /\b(anon|authenticated)\b/.test(match[3]!),
        )
        .map((match) => match[2]!);

      expect(
        granted.filter((table) => !CLIENT_WRITABLE_TABLES.includes(table)),
      ).toEqual([]);
    },
  );

  it("SELECT を許可しているのは許可リストの表だけ", () => {
    expect(
      clientReadableTables(GRANTS_SQL).filter(
        (table) => !CLIENT_READABLE_TABLES.includes(table),
      ),
    ).toEqual([]);
  });

  /**
   * 上の検査は `GRANT ... ON TABLE public.<表> TO ...;` の書式だけを見る。
   * 書式の違う GRANT（複数行・`ON ALL TABLES`・PUBLIC 宛て）で素通りしないよう、
   * クライアントロール宛ての GRANT 文を緩く数え、許可リストの分を超えないことを見る。
   */
  it("クライアントロール宛ての GRANT は許可リストの分だけ", () => {
    const allowed = new Set([
      ...CLIENT_READABLE_TABLES,
      ...CLIENT_WRITABLE_TABLES,
    ]);
    expect(
      [...GRANTS_SQL.matchAll(ANY_CLIENT_GRANT)].length,
    ).toBeLessThanOrEqual(allowed.size);
  });

  /**
   * GRANT を外していても、許すポリシーが残っていると「GRANT を戻した瞬間に開く」
   * 状態になる。許可リストが空のいま、置いてよいのは拒否だけのポリシーだけ。
   */
  it("許可リスト外の表に、拒否以外のポリシーを作っていない", () => {
    const all = policies(RLS_SQL);
    // 正規表現が壊れて 0 件になると、以下の検査が素通りしてしまう
    expect(all.map((policy) => policy.name)).toContain("user_roles_deny_all");

    expect(
      all
        .filter(
          (policy) =>
            !CLIENT_READABLE_TABLES.includes(policy.table) &&
            !CLIENT_WRITABLE_TABLES.includes(policy.table),
        )
        .filter((policy) => !DENY_ALL_BODY.test(policy.body))
        .map((policy) => policy.name),
    ).toEqual([]);
  });

  /**
   * Storage の書き込みはサーバー（サービスロール）だけが行い、読み取りは
   * 公開バケットの公開 URL で配る。公開 URL は RLS を通らないので、
   * storage.objects にクライアント向けのポリシーは 1 つも要らない。
   * 読み取りのポリシーを置くと、アバターのフォルダ名（= 利用者の id）や
   * 未掲載の広告画像を publishable key だけで一覧できる（2026-12 の監査）。
   */
  it("storage.objects にポリシーを作っていない", () => {
    // 正規表現の対象を取り違えて素通りしないよう、旧ポリシーの DROP があることも見る
    expect(STORAGE_SQL).toMatch(
      /DROP POLICY IF EXISTS "avatars_select_public"/,
    );
    expect(STORAGE_SQL).not.toMatch(/CREATE POLICY/i);
  });

  it("許可リスト外の表に書き込みのポリシーを作っていない", () => {
    const writablePolicies = [
      ...RLS_SQL.matchAll(
        /CREATE POLICY\s+"[^"]+"\s+ON\s+"?([a-z0-9_]+)"?\s+FOR\s+(INSERT|UPDATE|DELETE|ALL)\b/gi,
      ),
    ].map((match) => match[1]!);

    expect(
      writablePolicies.filter(
        (table) => !CLIENT_WRITABLE_TABLES.includes(table),
      ),
    ).toEqual([]);
  });
});
