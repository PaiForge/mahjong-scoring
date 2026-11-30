import { isNull, type SQL } from "drizzle-orm";

import { challengeResults } from "./schema";

/**
 * 管理者が取り除いていないチャレンジの記録に絞る条件
 * 有効なチャレンジ記録
 *
 * `challenge_results.deleted_at IS NULL`。`challenge_results` を読むクエリは
 * 管理画面の記録の一覧（取り除いた行も見返す）と退会の削除を除いてすべてこれを
 * 通す — ランキング（月間）・マイページの履歴・自己ベストとの比較・管理画面の
 * 集計のどれか 1 つでも漏れると、取り除いた記録がそこにだけ残る。ページングする
 * クエリは一覧と件数の両方に通す（片方だけだと件数が見える行数とずれる）。
 *
 * 別名を付けずに `challenge_results` を読む生 SQL にもそのまま埋め込める
 * （列は `"challenge_results"."deleted_at"` と出る）。
 *
 * 全期間ランキングは `challenge_best_scores` を読むので、この条件は通らない。
 * 取り除くときに自己ベストを残りの記録から組み直す（`remove-challenge-result.ts`）。
 */
export function liveChallengeResult(): SQL {
  return isNull(challengeResults.deletedAt);
}
