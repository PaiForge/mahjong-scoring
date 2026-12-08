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
 * 他人の行まで読める（own-row ではない SELECT ポリシーを持つ）ことを許す表。
 *
 * RLS は行を絞れても列を絞れない。全行を読めるポリシーに SELECT の GRANT を
 * 合わせると、publishable key だけで表の全列が全員分読める。ここには、どの列を
 * 誰に見せても構わない公開コンテンツだけを置く。
 *
 * profiles を足してはいけない。以前は全行を読めるポリシーと anon への SELECT が
 * あり、全利用者の id・SNS・banned_at・hidden_from_leaderboard が列挙でき、
 * 公開プロフィールが隠す BAN 中の利用者まで見えた（2026-11 の監査）。他の利用者に
 * 見せる列はサーバのクエリ（getPublicProfileByUsername）が選んで返す。
 */
const PUBLIC_READ_TABLES: readonly string[] = ["announcements"];

const OWN_ROW_CONDITION = /^\(?\s*auth\.uid\(\)\s*=\s*user_id\s*\)?$/;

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

/** `CREATE POLICY ... ON <name> FOR SELECT USING (<条件>)` を表ごとに集める */
function selectPolicyConditions(sql: string): Map<string, string[]> {
  const conditions = new Map<string, string[]>();
  for (const match of sql.matchAll(
    /CREATE POLICY\s+"[^"]+"\s+ON\s+"?([a-z0-9_]+)"?\s+FOR\s+SELECT\s+USING\s*\(([\s\S]*?)\);/gi,
  )) {
    const table = match[1]!;
    conditions.set(table, [...(conditions.get(table) ?? []), match[2]!.trim()]);
  }
  return conditions;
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

  /**
   * GRANT を外していても、書き込みのポリシーが残っていると「GRANT を戻した
   * 瞬間に開く」状態になる。許可リスト外の表は書き込みポリシーごと持たない。
   * いまは許可リストが空（章の読了がレッスンの完了へ畳まれ、クライアントが
   * 直接書く表は無くなった）なので、書き込みのポリシーは 1 つも無いのが正。
   */
  it("SELECT を付けた表は、公開コンテンツ以外は自分の行しか読めない", () => {
    const readable = clientReadableTables(GRANTS_SQL);
    const policies = selectPolicyConditions(RLS_SQL);

    // 正規表現が壊れて 0 件になると、以下の検査が素通りしてしまう
    expect(readable).toContain("announcements");

    const exposed = readable.filter(
      (table) =>
        !PUBLIC_READ_TABLES.includes(table) &&
        (policies.get(table) ?? []).some(
          (condition) => !OWN_ROW_CONDITION.test(condition),
        ),
    );
    expect(exposed).toEqual([]);
  });

  it("anon に SELECT を付けているのは公開コンテンツの表だけ", () => {
    const anonReadable = [
      ...GRANTS_SQL.matchAll(
        /^GRANT\s+([A-Z, ]+?)\s+ON TABLE public\.([a-z0-9_]+)\s+TO\s+([a-z, ]+);/gm,
      ),
    ]
      .filter(
        (match) => match[1]!.includes("SELECT") && /\banon\b/.test(match[3]!),
      )
      .map((match) => match[2]!);

    expect(
      anonReadable.filter((table) => !PUBLIC_READ_TABLES.includes(table)),
    ).toEqual([]);
  });

  it("profiles はクライアントロールに読ませない", () => {
    expect(clientReadableTables(GRANTS_SQL)).not.toContain("profiles");
    expect(selectPolicyConditions(RLS_SQL).has("profiles")).toBe(false);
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
