import { challengeTestDb } from "./test-database";

/**
 * 一時テーブルを使う統合テスト用の `@/lib/db` の差し替え
 * 一時テーブルDBモック
 *
 * スキーマはそのまま、`db` だけをテスト用の接続（{@link challengeTestDb}）に
 * 置き換える。`CHALLENGE_TEST_DATABASE_URL` が無ければ `db` は undefined で、
 * テスト側はその場合を skip する。チャレンジ以外のテストも、一時テーブルで足りる
 * ものはこれを使う:
 *
 * ```ts
 * vi.mock("../db", async () => await import("../challenge/test-database-mock"));
 * ```
 *
 * このモジュールはテスト専用。
 */
export * from "../db/schema";

export const db = process.env.CHALLENGE_TEST_DATABASE_URL
  ? challengeTestDb()
  : undefined;
