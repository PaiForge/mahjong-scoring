import { sql } from "drizzle-orm";

import type { TransactionClient } from "./index";
import { excludedRanksBetter } from "./ranking-order";
import { challengeBestScores, type NewChallengeBestScore } from "./schema";

/**
 * 自己ベストの候補の 1 行（土俵・成績・達成日時）
 * 自己ベスト候補
 */
export type BestScoreCandidate = Readonly<
  Required<
    Pick<
      NewChallengeBestScore,
      | "userId"
      | "menuType"
      | "leaderboardKey"
      | "tableFormat"
      | "score"
      | "incorrectAnswers"
      | "timeTaken"
      | "achievedAt"
    >
  >
>;

/**
 * 自己ベストの行を、候補が既存より上位のときだけ書き換える（無ければ入れる）
 * 自己ベスト上位更新
 *
 * 上位かどうかはランキングと同じ順序規則（{@link excludedRanksBetter}）で決める。
 * 保存（新しい記録）と取り消し（残った記録から選び直したベスト）が同じ規則で
 * 決着するよう、どちらもここを通す。
 *
 * @param tx - 呼び出し側のトランザクション
 * @param candidate - 自己ベストの候補
 */
export async function upsertBestScoreIfBetter(
  tx: TransactionClient,
  candidate: BestScoreCandidate,
): Promise<void> {
  await tx
    .insert(challengeBestScores)
    .values(candidate)
    .onConflictDoUpdate({
      target: [
        challengeBestScores.userId,
        challengeBestScores.menuType,
        challengeBestScores.leaderboardKey,
        challengeBestScores.tableFormat,
      ],
      set: {
        score: sql`EXCLUDED.score`,
        incorrectAnswers: sql`EXCLUDED.incorrect_answers`,
        timeTaken: sql`EXCLUDED.time_taken`,
        achievedAt: sql`EXCLUDED.achieved_at`,
        updatedAt: sql`now()`,
      },
      setWhere: excludedRanksBetter(challengeBestScores),
    });
}
