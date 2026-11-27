import { sql } from "drizzle-orm";
import { revalidateTag } from "next/cache";

import {
  isLeaderboardBoard,
  isLeaderboardMenuType,
} from "@mahjong-scoring/features/leaderboard/boards";

import { expireLeaderboardBoardCache } from "../cache-tags";
import { expHeatmapCacheTag } from "./get-exp-heatmap-data";
import { db } from "./index";
import { excludedRanksBetter } from "./ranking-order";
import { grantChallengeExp } from "./save-exp";
import {
  challengeBestScores,
  challengeResults,
  type NewChallengeResult,
} from "./schema";

/**
 * 書き込む 1 回のチャレンジの成績
 * チャレンジ結果入力
 *
 * `challenge_results` / `challenge_best_scores` が共有する成績の列
 * （`scoreTupleColumns`）そのもの。DB に既定値がある `incorrectAnswers` も
 * 呼び出し側が必ず渡す（挑戦の確定時には確定しているため）。
 */
export type ChallengeResultInput = Readonly<
  Required<
    Pick<
      NewChallengeResult,
      | "userId"
      | "menuType"
      | "leaderboardKey"
      | "score"
      | "incorrectAnswers"
      | "timeTaken"
    >
  >
>;

export interface SaveChallengeResultReturn {
  /** 挿入された `challenge_results.id`。結果ページでの EXP 再取得に使用。 */
  readonly challengeResultId: string;
}

/**
 * チャレンジ結果を DB に書き込む
 * チャレンジ結果保存
 *
 * 以下の処理を 1 つのトランザクション内で行う:
 * 1. `challenge_results` に INSERT（追記専用ログ、週間/月間ランキング用）
 * 2. `challenge_best_scores` に UPSERT（全期間ベスト）
 * 3. `exp_events` + `user_exp` に EXP 付与（{@link grantChallengeExp}）
 *
 * コミットの後、ランキングに載る土俵ならその土俵のランキングのキャッシュを
 * 捨てる（全期間・月間とも保存の直後から新しい記録を出す）。
 *
 * UPSERT は新結果が既存より上位の場合のみ更新する。上位かどうかの判定は
 * ランキングと同じ順序規則（{@link excludedRanksBetter}）から導出する。
 *
 * @param now 自己ベストの達成日時。チャレンジを確定した時刻を渡す
 * @returns 挿入された `challenge_results.id`
 */
export async function saveChallengeResult(
  input: ChallengeResultInput,
  connection: Pick<typeof db, "transaction"> = db,
  now: Date = new Date(),
): Promise<SaveChallengeResultReturn> {
  const {
    userId,
    menuType,
    leaderboardKey,
    score,
    incorrectAnswers,
    timeTaken,
  } = input;

  const result = await connection.transaction(async (tx) => {
    // 1. Append to challenge_results (all results, for period-based rankings)
    const [inserted] = await tx
      .insert(challengeResults)
      .values({
        userId,
        menuType,
        leaderboardKey,
        score,
        incorrectAnswers,
        timeTaken,
      })
      .returning({ id: challengeResults.id });

    // 2. UPSERT into challenge_best_scores (all-time best per user/menu/key)
    //    Only updates when the new result ranks strictly higher.
    await tx
      .insert(challengeBestScores)
      .values({
        userId,
        menuType,
        leaderboardKey,
        score,
        incorrectAnswers,
        timeTaken,
        achievedAt: now,
      })
      .onConflictDoUpdate({
        target: [
          challengeBestScores.userId,
          challengeBestScores.menuType,
          challengeBestScores.leaderboardKey,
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

    // 3. Grant EXP based on this challenge result
    const expInfo = await grantChallengeExp(tx, {
      userId,
      challengeResultId: inserted.id,
      menuType,
      score,
      incorrectAnswers,
      timeTaken,
      leaderboardKey,
    });

    return {
      challengeResultId: inserted.id,
      expGranted: expInfo !== undefined,
    };
  });

  // EXP が付与された場合のみ、ヒートマップのキャッシュタグを無効化する。
  // 未登録 menuType（開発中練習）の場合は付与自体がスキップされるためキャッシュ無効化も不要。
  //
  // `{ expire: 0 }` で次の読み込みをキャッシュミスにする。推奨の `"max"` は
  // stale-while-revalidate で、無効化の直後の 1 回は古い値を返す — チャレンジを
  // 終えてすぐマイページ（web・アプリ）を開くと当日分が出ず、開き直して初めて出た。
  // `updateTag` はアプリ向け API（Route Handler）からも通るこの経路では使えない。
  if (result.expGranted) {
    revalidateTag(expHeatmapCacheTag(userId), { expire: 0 });
  }

  // ランキングに載る土俵なら、その土俵のランキングのキャッシュを捨てる。
  // 捨てないと保存から最大 5 分（とその後の 1 回）は全期間・月間とも古い
  // 一覧が返り、全期間と月間でキャッシュの切れる時刻が違うため、片方にだけ
  // 新記録が出て片方に出ない時間ができる。自己ベストを更新しなかった回も
  // 月間の最良は変わりうるので、更新の有無では絞らない
  if (isLeaderboardMenuType(menuType)) {
    const board = { menuType, variant: leaderboardKey };
    if (isLeaderboardBoard(board)) {
      expireLeaderboardBoardCache(board);
    }
  }

  return { challengeResultId: result.challengeResultId };
}
