import { describe, expect, it, vi } from "vitest";
import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";

import type { TransactionClient } from "@/lib/db";
import { lockByKey } from "../advisory-lock";

const dialect = new PgDialect();

/** `tx.execute` に渡った SQL を記録するだけのトランザクションの代役。 */
function fakeTransaction(): {
  tx: TransactionClient;
  executed: SQL[];
} {
  const executed: SQL[] = [];
  const execute = vi.fn((query: SQL) => {
    executed.push(query);
    return Promise.resolve([]);
  });
  return { tx: { execute } as unknown as TransactionClient, executed };
}

describe("lockByKey", () => {
  it("名前空間とキーを「:」でつないだ 1 つのバインド変数のハッシュで、トランザクション単位のロックを取る", async () => {
    const { tx, executed } = fakeTransaction();

    await lockByKey(tx, "apple-transaction", "2000000123");

    expect(executed).toHaveLength(1);
    expect(dialect.sqlToQuery(executed[0]!)).toMatchObject({
      sql: "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
      params: ["apple-transaction:2000000123"],
    });
  });

  it("キーに「:」や引用符を含んでも SQL の文面には入らず、引数として渡る", async () => {
    const { tx, executed } = fakeTransaction();

    await lockByKey(tx, "google-purchase", "a:b'c");

    expect(dialect.sqlToQuery(executed[0]!)).toMatchObject({
      sql: "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
      params: ["google-purchase:a:b'c"],
    });
  });
});
