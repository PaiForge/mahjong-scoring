// @vitest-environment node
import { randomUUID } from "node:crypto";

import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type { TransactionClient } from "../db";
import { requireLocalDatabaseUrl } from "../db/isolated-schema-test-db";
import * as schema from "../db/schema";

vi.mock("@/lib/log-error", async () => await import("@/test/log-error-mock"));
vi.mock("@/lib/db", () => ({ db: undefined }));

import { findDiscardableRegistrations } from "./email-sign-up";

/**
 * 作り直してよい登録の条件を、ローカルの Supabase の実 DB（`auth.users`・
 * `auth.identities`・`public.profiles`）で 1 つずつ確かめる。
 *
 * `SUPABASE_ACCESS_TEST_DATABASE_URL`（ローカルホストの DB だけ。例:
 * `postgresql://postgres:postgres@127.0.0.1:56322/postgres`）を指定したときだけ走る。
 * 行はトランザクションの中で作り、必ず巻き戻す。
 */
const url = process.env.SUPABASE_ACCESS_TEST_DATABASE_URL;

/** 巻き戻すために投げる。トランザクションの中で得た値を外へ運ぶ */
class Rollback<T> extends Error {
  constructor(readonly value: T) {
    super("rollback");
  }
}

describe.skipIf(!url)("作り直してよい登録の条件（ローカルの Supabase）", () => {
  let client: postgres.Sql;
  let db: ReturnType<typeof drizzle<typeof schema>>;

  beforeAll(() => {
    client = postgres(
      requireLocalDatabaseUrl(url, "SUPABASE_ACCESS_TEST_DATABASE_URL"),
      { max: 1, prepare: false },
    );
    db = drizzle(client, { schema });
  });

  afterAll(async () => {
    await client?.end();
  });

  /**
   * 未確認のメール登録 1 件を作り、`change` で 1 つの条件を崩してから検索する。
   * 結果は巻き戻す
   */
  async function discardableAfter(
    change?: (
      tx: TransactionClient,
      id: string,
      email: string,
    ) => Promise<void>,
  ): Promise<{ readonly id: string; readonly found: readonly string[] }> {
    const id = randomUUID();
    const email = `discard-${id}@example.com`;
    try {
      await db.transaction(async (tx) => {
        await tx.execute(sql`
          insert into auth.users (id, aud, role, email, encrypted_password, created_at, updated_at)
          values (${id}, 'authenticated', 'authenticated', ${email}, 'x', now(), now())
        `);
        await tx.execute(sql`
          insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
          values (${id}, ${id}, ${JSON.stringify({ sub: id, email })}::jsonb, 'email', now(), now())
        `);
        await change?.(tx, id, email);
        // 大文字で引いても見つかる（アドレスは小文字にして比べる）
        throw new Rollback(
          await findDiscardableRegistrations(tx, email.toUpperCase()),
        );
      });
    } catch (error) {
      if (error instanceof Rollback)
        return { id, found: error.value as string[] };
      throw error;
    }
    throw new Error("unreachable");
  }

  it("未確認・未ログインで、メール以外の手段もプロフィールも無い登録は対象", async () => {
    const { id, found } = await discardableAfter();
    expect(found).toEqual([id]);
  });

  it.each<[string, (tx: TransactionClient, id: string) => Promise<void>]>([
    [
      "メールを確認済み",
      async (tx, id) => {
        await tx.execute(
          sql`update auth.users set email_confirmed_at = now() where id = ${id}`,
        );
      },
    ],
    [
      "ログインしたことがある",
      async (tx, id) => {
        await tx.execute(
          sql`update auth.users set last_sign_in_at = now() where id = ${id}`,
        );
      },
    ],
    [
      "BAN されている",
      async (tx, id) => {
        await tx.execute(
          sql`update auth.users set banned_until = now() + interval '1 day' where id = ${id}`,
        );
      },
    ],
    [
      "論理削除されている",
      async (tx, id) => {
        await tx.execute(
          sql`update auth.users set deleted_at = now() where id = ${id}`,
        );
      },
    ],
    [
      "招待されたユーザー",
      async (tx, id) => {
        await tx.execute(
          sql`update auth.users set invited_at = now() where id = ${id}`,
        );
      },
    ],
    [
      "SSO のユーザー",
      async (tx, id) => {
        await tx.execute(
          sql`update auth.users set is_sso_user = true where id = ${id}`,
        );
      },
    ],
    [
      "匿名のユーザー",
      async (tx, id) => {
        await tx.execute(
          sql`update auth.users set is_anonymous = true where id = ${id}`,
        );
      },
    ],
    [
      "メール以外の手段（Google）を持つ",
      async (tx, id) => {
        await tx.execute(sql`
          insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
          values (${`google-${id}`}, ${id}, ${JSON.stringify({ sub: `google-${id}` })}::jsonb, 'google', now(), now())
        `);
      },
    ],
    [
      "プロフィールの行がある",
      async (tx, id) => {
        await tx.execute(sql`
          insert into public.profiles (id, username)
          values (${id}, ${`u${id.slice(0, 8)}`})
        `);
      },
    ],
  ])("%s 登録は対象にしない", async (_label, change) => {
    const { found } = await discardableAfter(change);
    expect(found).toEqual([]);
  });
});
