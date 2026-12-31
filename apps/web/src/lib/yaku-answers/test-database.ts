import { createIsolatedSchemaTestDb } from "../db/isolated-schema-test-db";
import { ACCOUNT_DELETIONS_MIGRATIONS } from "../db/test-migrations";

/**
 * 役の解答の記録の統合テスト用の DB
 * 役の解答記録テストDB
 *
 * この実行だけの専用スキーマ（{@link createIsolatedSchemaTestDb}。接続先・環境変数は
 * そちら）に `yaku_answer_records` と退会確認の DDL を流す。このモジュールはテスト専用。
 */
const testDb = createIsolatedSchemaTestDb({
  prefix: "yaku_answers",
  migrations: [
    ...ACCOUNT_DELETIONS_MIGRATIONS,
    "20261222102512_create_yaku_answer_records.sql",
  ],
});

/** テスト用スキーマへの接続 */
export function yakuAnswersTestDb() {
  return testDb.db();
}

/** 専用スキーマを作り、表の DDL を流す */
export async function setupYakuAnswersTestDb() {
  await testDb.setup();
}

/** 行を空にする（テストの間で使う） */
export async function clearYakuAnswersTestDb() {
  await testDb.clear(["yaku_answer_records", "account_deletions"]);
}

/** この実行が作ったスキーマだけを破棄して接続を閉じる */
export async function closeYakuAnswersTestDb() {
  await testDb.close();
}
