import { dailyProblemTestDb } from "./test-database";

/**
 * 本日の問題の実 DB の統合テスト用の `@/lib/db` の差し替え
 * 統合テストDBモック
 *
 * スキーマはそのまま、`db` だけをテスト用スキーマへの接続（{@link dailyProblemTestDb}）に
 * 置き換える。`BILLING_TEST_DATABASE_URL` が無ければ `db` は undefined で、
 * テスト側はその場合を skip する:
 *
 * ```ts
 * vi.mock("@/lib/db", async () => await import("@/lib/daily-problem/test-database-mock"));
 * ```
 *
 * このモジュールはテスト専用。
 */
export * from "../db/schema";

export const db = process.env.BILLING_TEST_DATABASE_URL
  ? dailyProblemTestDb()
  : undefined;
