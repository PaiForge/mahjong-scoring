import { yakuAnswersTestDb } from "./test-database";

/**
 * 役の解答の記録の実 DB の統合テスト用の `@/lib/db` の差し替え
 * 統合テストDBモック
 *
 * スキーマはそのまま、`db` だけをテスト用スキーマへの接続に置き換える。
 * `BILLING_TEST_DATABASE_URL` が無ければ `db` は undefined で、テスト側は skip する。
 * このモジュールはテスト専用。
 */
export * from "../db/schema";

export const db = process.env.BILLING_TEST_DATABASE_URL
  ? yakuAnswersTestDb()
  : undefined;
