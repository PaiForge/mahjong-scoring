// @vitest-environment node
import { randomUUID } from "node:crypto";

import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { requireLocalDatabaseUrl } from "../isolated-schema-test-db";

/**
 * クライアント向けロール（anon / authenticated）に開いている口を、
 * `pnpm db:run-migrate` を流したローカルの Supabase の実 DB で確かめる。
 *
 * `rls-coverage.test.ts` は SQL の文面を見るので、文面に現れない権限
 * （Supabase の既定、過去に付いたまま残ったもの）は検出できない。こちらは
 * カタログと、ロールを切り替えた読み取りで確かめる。
 *
 * `SUPABASE_ACCESS_TEST_DATABASE_URL`（ローカルホストの DB だけ。例:
 * `postgresql://postgres:postgres@127.0.0.1:56322/postgres`）を指定したときだけ走る。
 * 書き込みはトランザクションの中だけで行い、必ず巻き戻す。
 */
const url = process.env.SUPABASE_ACCESS_TEST_DATABASE_URL;

/** 巻き戻すために投げる。トランザクションの中で得た値を外へ運ぶ */
class Rollback<T> extends Error {
  constructor(readonly value: T) {
    super("rollback");
  }
}

describe.skipIf(!url)(
  "クライアント向けロールの口（ローカルの Supabase）",
  () => {
    // skipIf でも describe の本体は収集のために走るので、接続は beforeAll で作る
    let sql: postgres.Sql;

    beforeAll(() => {
      sql = postgres(
        requireLocalDatabaseUrl(url, "SUPABASE_ACCESS_TEST_DATABASE_URL"),
        { max: 1, prepare: false },
      );
    });

    afterAll(async () => {
      await sql?.end();
    });

    /**
     * トランザクションの中で `fn` を実行し、結果を返して必ず巻き戻す
     * 巻き戻し付き実行
     */
    async function inRollback<T>(
      fn: (tx: postgres.TransactionSql) => Promise<T>,
    ): Promise<T> {
      try {
        await sql.begin(async (tx) => {
          throw new Rollback(await fn(tx));
        });
      } catch (error) {
        if (error instanceof Rollback) return error.value as T;
        throw error;
      }
      throw new Error("トランザクションが巻き戻されなかった");
    }

    /**
     * 公開バケットの画像は公開 URL で配り、公開 URL は RLS を通らない。
     * storage.objects に読み取りのポリシーがあると、publishable key だけで
     * アバターのフォルダ名（= 利用者の id）や未掲載の広告画像を一覧できる。
     */
    it.each(["anon", "authenticated"])(
      "%s は公開バケットのオブジェクトを一覧できない",
      async (role) => {
        const visible = await inRollback(async (tx) => {
          await tx`
          INSERT INTO storage.objects (bucket_id, name)
          VALUES
            ('avatars', ${`${randomUUID()}/avatar.webp`}),
            ('ad-creatives', ${`${randomUUID()}.webp`})
        `;
          await tx`
          SELECT set_config(
            'request.jwt.claims',
            ${JSON.stringify({ sub: randomUUID(), role })},
            true
          )
        `;
          await tx.unsafe(`SET LOCAL ROLE ${role}`);
          const [row] = await tx<{ n: number }[]>`
          SELECT count(*)::int AS n
          FROM storage.objects
          WHERE bucket_id IN ('avatars', 'ad-creatives')
        `;
          return row!.n;
        });

        expect(visible).toBe(0);
      },
    );

    /**
     * クライアントは表を直接読み書きしない（読み書きはサーバーの直 DB 接続）。
     * GRANT は足し算で、SQL から GRANT 文を消しても付いた権限は残るので、
     * 文面ではなくカタログで見る。
     */
    it.each(["anon", "authenticated"])(
      "%s は public のどの表・ビューにも権限を持たない",
      async (role) => {
        const relations = await sql<{ relation: string }[]>`
          SELECT c.relname AS relation
          FROM pg_class c
          JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = 'public'
            AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
            AND has_table_privilege(${role}, c.oid,
              'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
          ORDER BY 1
        `;

        expect(relations.map((row) => row.relation)).toEqual([]);
      },
    );

    /**
     * 関数は表の一括 REVOKE の対象外で、Postgres の既定では作った時点で PUBLIC に
     * EXECUTE が付く。Data API が有効なら RPC（`/rest/v1/rpc/<名前>`）として
     * publishable key だけで呼べる。集約・ウィンドウ関数・プロシージャも含めて見る。
     *
     * トリガー関数（戻り値が `trigger`）は数えない。Postgres は直接の呼び出しを
     * 権限に関わらず断り（"trigger functions can only be called as triggers"）、
     * PostgREST も RPC として公開せず、発火時には EXECUTE を確かめない。既定の権限を
     * 落とす前に作られた DB では `update_updated_at_column()` に PUBLIC の EXECUTE が
     * 残る（`CREATE OR REPLACE` は権限を作り直さない）が、開いている口にはならない。
     */
    it.each(["anon", "authenticated"])(
      "%s は public のどの関数も実行できない",
      async (role) => {
        const functions = await sql<{ fn: string }[]>`
          SELECT p.oid::regprocedure::text AS fn
          FROM pg_proc p
          JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'public'
            AND p.prorettype <> 'trigger'::regtype
            AND has_function_privilege(${role}, p.oid, 'EXECUTE')
          ORDER BY 1
        `;

        expect(functions.map((row) => row.fn)).toEqual([]);
      },
    );

    /**
     * シーケンスの権限は表とは別に付く。USAGE があれば `nextval` で採番を進め、
     * SELECT があれば `currval` / 行の読み取りで件数を推し量れる。
     *
     * `has_sequence_privilege` はシーケンス以外の oid でエラーになり、WHERE の条件は
     * 書いた順に評価されるとは限らないので、`CASE` で `relkind` の確認を先にさせる。
     */
    it.each(["anon", "authenticated"])(
      "%s は public のどのシーケンスにも権限を持たない",
      async (role) => {
        const sequences = await sql<{ sequence: string }[]>`
          SELECT c.relname AS sequence
          FROM pg_class c
          JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = 'public'
            AND CASE
              WHEN c.relkind = 'S'
                THEN has_sequence_privilege(${role}, c.oid, 'USAGE, SELECT, UPDATE')
              ELSE false
            END
          ORDER BY 1
        `;

        expect(sequences.map((row) => row.sequence)).toEqual([]);
      },
    );

    /**
     * 権限を付けていないことが第一の守りで、RLS は誰かが GRANT を足したときの
     * 第二の守り。RLS が無効な表は、GRANT が 1 つ付いた瞬間に全行が開く。
     */
    it("public の表はすべて RLS が有効", async () => {
      const tables = await sql<{ relation: string }[]>`
        SELECT c.relname AS relation
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
          AND c.relkind IN ('r', 'p')
          AND NOT c.relrowsecurity
        ORDER BY 1
      `;

      expect(tables.map((row) => row.relation)).toEqual([]);
    });

    /**
     * ポリシーは拒否だけのもの（`USING (false)`）しか置かない。条件付きで通す
     * ポリシーは、サーバー側の検証を迂回して直接読み書きできる口になる
     * （以前の設計のポリシーが SQL から消えても DB に残っている場合を含む）。
     * `qual` / `with_check` は Postgres が正規化した式の文面で、拒否は `false`。
     * `with_check` は省略すると NULL（`USING` の式が使われる）。
     */
    it("public のポリシーは拒否だけ", async () => {
      const permissive = await sql<
        { policy: string; qual: string | null; check: string | null }[]
      >`
        SELECT
          tablename || '.' || policyname AS policy,
          qual,
          with_check AS check
        FROM pg_policies
        WHERE schemaname = 'public'
          AND (
            qual IS DISTINCT FROM 'false'
            OR (with_check IS NOT NULL AND with_check <> 'false')
          )
        ORDER BY 1
      `;

      expect(permissive).toEqual([]);
    });

    /**
     * 既定の権限が残っていると、新しい表・関数はマイグレーションで作られた瞬間から
     * クライアントロールに開く（関数は一括 REVOKE の対象外なので、その後も開いた
     * まま）。マイグレーションと同じ postgres ロールで作って確かめる。
     */
    it.each(["anon", "authenticated"])(
      "これから public に作る表・関数は %s に閉じて生まれる",
      async (role) => {
        const access = await inRollback(async (tx) => {
          await tx`CREATE TABLE public.client_role_access_probe (id int)`;
          await tx`
          CREATE FUNCTION public.client_role_access_probe_fn() RETURNS int
          LANGUAGE sql AS 'SELECT 1'
        `;
          const [row] = await tx<
            { table: boolean; truncate: boolean; execute: boolean }[]
          >`
          SELECT
            has_table_privilege(${role}, 'public.client_role_access_probe',
              'SELECT, INSERT, UPDATE, DELETE') AS table,
            has_table_privilege(${role}, 'public.client_role_access_probe',
              'TRUNCATE') AS truncate,
            has_function_privilege(${role},
              'public.client_role_access_probe_fn()', 'EXECUTE') AS execute
        `;
          return row!;
        });

        expect(access).toEqual({
          table: false,
          truncate: false,
          execute: false,
        });
      },
    );
  },
);
