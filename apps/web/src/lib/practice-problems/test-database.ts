import { createIsolatedSchemaTestDb } from "../db/isolated-schema-test-db";
import { practiceProblems, type PracticeProblem } from "../db/schema";

/**
 * 問題の保存の統合テスト用の DB
 * 問題保存テストDB
 *
 * この実行だけの専用スキーマ（{@link createIsolatedSchemaTestDb}。接続先・
 * 環境変数・複数接続の理由はそちら）に `practice_problems` と属性の 2 表の DDL を流す。
 *
 * このモジュールはテスト専用。
 */

const testDb = createIsolatedSchemaTestDb({
  prefix: "practice_problems",
  migrations: [
    "20261115230546_create_practice_problems.sql",
    // 保存の入口が属性の行も書く（`facets.ts`）
    "20261122002406_create_practice_problem_facets.sql",
    "20261122064739_allow_unmapped_yaku_facet_error.sql",
  ],
});
const { namespace } = testDb;

/** テスト用スキーマへの接続（最大 4 接続） */
export function practiceProblemsTestDb() {
  return testDb.db();
}

/** 専用スキーマを作り、保存問題と属性の表の DDL だけを流す */
export async function setupPracticeProblemsTestDb() {
  await testDb.setup();
}

/**
 * Supabase のクライアントロールがあるか（通常の PostgreSQL では RLS のロール検証だけ省く）
 */
export async function hasPracticeProblemsClientRole(): Promise<boolean> {
  const client = testDb.connect();
  const roles =
    await client`SELECT 1 FROM pg_roles WHERE rolname = 'authenticated'`;
  return roles.length > 0;
}

/**
 * 一括 REVOKE より前を再現し、権限のあるクライアントロールでアクセスする
 * 保存問題のRLS検証
 *
 * 専用スキーマ内だけに権限を付ける。ロールはトランザクション内で切り替えるので、
 * プールの次の利用者に持ち越さない。Supabase ローカルの authenticated を使う。
 */
export async function queryPracticeProblemsAsClient(
  operation: "read" | "insert",
) {
  const client = testDb.connect();
  return client.begin(async (connection) => {
    await connection.unsafe(
      `GRANT USAGE ON SCHEMA "${namespace}" TO authenticated`,
    );
    await connection.unsafe(
      `GRANT SELECT, INSERT ON "${namespace}"."practice_problems" TO authenticated`,
    );
    await connection`SET LOCAL ROLE authenticated`;
    if (operation === "read") {
      return connection.unsafe(
        `SELECT * FROM "${namespace}"."practice_problems"`,
      );
    }
    return connection.unsafe(`INSERT INTO "${namespace}"."practice_problems"
      (kind, schema_version, identity_version, content_hash, payload, source)
      VALUES ('agari-score', 1, 1, repeat('0', 64), '{}', 'web')`);
  });
}

let insertedProblems = 0;

/**
 * 保存の入口を通さずに盤面を 1 行入れて ID を返す（属性の行は無い）
 *
 * 同一性のハッシュは行ごとに別の値にする（一意制約に当たらないように）。
 * 保存の日時は入れた順に 1 秒ずつ新しくする（古い順・新しい順に読むことを
 * 確かめられるように）。
 *
 * @param kind - 盤面の種類
 * @param payload - 盤面
 */
export async function insertPracticeProblem(
  kind: "agari-score" | "tenpai-score",
  payload: PracticeProblem["payload"],
): Promise<string> {
  insertedProblems += 1;
  const [row] = await practiceProblemsTestDb()
    .insert(practiceProblems)
    .values({
      kind,
      schemaVersion: 1,
      identityVersion: 1,
      contentHash: insertedProblems.toString(16).padStart(64, "0"),
      payload,
      source: "web",
      createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, insertedProblems)),
    })
    .returning({ id: practiceProblems.id });
  if (!row) throw new Error("Missing fixture");
  return row.id;
}

/** 行を空にする（テストの間で使う） */
export async function clearPracticeProblemsTestDb() {
  await testDb.clear(["practice_problems"]);
}

/** この実行が作ったスキーマだけを破棄して接続を閉じる */
export async function closePracticeProblemsTestDb() {
  await testDb.close();
}
