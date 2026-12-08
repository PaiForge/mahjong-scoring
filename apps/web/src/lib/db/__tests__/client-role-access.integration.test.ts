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
