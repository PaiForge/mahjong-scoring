import { sql } from "drizzle-orm";
import "server-only";

import type { TransactionClient } from "@/lib/db";

/**
 * 名前空間とキーの組でトランザクション単位の advisory lock を取る
 * キー付き advisory lock
 *
 * `pg_advisory_xact_lock` なので、ロックはトランザクションの終わり（コミット・
 * ロールバック）で外れ、明示的に解放しない。鍵は名前空間とキーを `:` で
 * つないだ 1 つの文字列（例 `apple-transaction:<取引 ID>`）を
 * `hashtextextended(…, 0)` で 64 ビットに畳んだもの。文字列はバインド変数 1 つ
 * として渡し、SQL の文面に埋め込まない。
 *
 * 名前空間の文字列は呼び出し側で固定し、一度使い始めたら変えない。デプロイ中は
 * 新旧のプロセスが同時に動くため、同じ対象に同じ鍵を作れないと直列化が
 * 抜ける。ロックを取る順序（どのロックの後にどれを取るか）の規約は、
 * 呼び出し側の関数（`lockAppleTransaction` 等）の TSDoc に置く。
 *
 * @param tx - ロックを保持するトランザクション
 * @param namespace - 鍵の種類を分ける接頭辞（`billing-payment` 等）
 * @param key - 名前空間の中で直列化する対象の ID
 */
export async function lockByKey(
  tx: TransactionClient,
  namespace: string,
  key: string,
): Promise<void> {
  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${`${namespace}:${key}`}, 0))`,
  );
}
