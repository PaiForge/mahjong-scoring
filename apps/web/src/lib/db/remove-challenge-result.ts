import "server-only";

import { and, asc, eq, sql } from "drizzle-orm";

import { liveChallengeResult } from "./challenge-results-visibility";
import type { TransactionClient } from "./index";
import {
  excludedRanksBetter,
  rankingOrder,
  type RankingValues,
} from "./ranking-order";
import { reverseChallengeExp } from "./save-exp";
import { challengeBestScores, challengeResults } from "./schema";

/**
 * 取り除いた記録と、取り除いたことで変わったもの
 * 取り除いたチャレンジ記録
 *
 * 記録の行は `deleted_at` を入れて残るが、`bestBefore` と `expReversed` は
 * 取り除きで上書きした状態を表す。監査ログの metadata に載せる — 前の値が
 * 残るのはそこだけ。
 */
export interface RemovedChallengeResult {
  readonly id: string;
  readonly userId: string;
  readonly menuType: string;
  readonly leaderboardKey: string;
  readonly score: number;
  readonly incorrectAnswers: number;
  readonly timeTaken: number;
  readonly createdAt: Date;
  /** 取り除く前の自己ベスト（その土俵）。行が無かったら null */
  readonly bestBefore: RankingValues | null;
  /** 残った記録から組み直した自己ベスト。記録が残らなければ null（行を消した） */
  readonly bestAfter: RankingValues | null;
  /** 取り消した EXP。付与が無い・取り消し済みなら 0 */
  readonly expReversed: number;
}

/**
 * 有効なチャレンジの記録を 1 件取り除き、そこから導いたものを揃え直す
 * チャレンジ記録の取り除き
 *
 * 呼び出し側のトランザクション（`tx`）の中で、次の順に行う。監査ログを同じ
 * トランザクションで書けるよう、コミットは呼び出し側に任せる。
 * 1. 記録の行を有効なものに限ってロックして読む（`FOR UPDATE`）
 * 2. その土俵（ユーザー × 練習 × バリアント）の自己ベストの行をロックして読む
 * 3. 記録に `deleted_at` を入れる
 * 4. 残った有効な記録のうち最良の 1 件を、ランキングと同じ順序で読む
 * 5. 自己ベストの行をそれで書き換える（無かったら入れる・何も残らなければ消す）
 * 6. 付与した EXP を取り消す（{@link reverseChallengeExp}）
 *
 * 月間ランキング・マイページの履歴・自己ベストとの比較は有効な記録だけを読む
 * （`liveChallengeResult`）ので、3 で勝手に消える。全期間ランキングと黒帯への道の
 * 「練習した」は `challenge_best_scores` を読むので、5 で揃え直す。
 *
 * @design 書く前に自己ベストの行をロックする
 * 同じ土俵で同時に記録が保存されると、保存側はこの行を UPSERT する。READ COMMITTED
 * では 4 の読み出しにまだコミットされていない新しい記録が見えないので、ロックが
 * 無いと 5 が保存側の UPSERT の後に走り、新しいベストを古い記録で上書きしうる。
 * ロックを持てば保存側の UPSERT はこのコミットを待ち、組み直した行に対して
 * 「より上位なら更新」を評価し直す。記録の行を先にロックするのは、保存側も
 * 記録の表 → ベストの表の順に触るので、両者のロックの順を揃えるため。
 *
 * @design 取り除いた記録がベストだったかに関わらず組み直す
 * 判定に要るのは 1 クエリで、比較のロジックを別に持たずに済む。何かの理由で
 * 記録とずれていたベストの行も、ついでに正しくなる。
 *
 * @design やらないこと
 * - 段級位は取り消さない。段級位は昇級試験の合否で付与し、チャレンジの記録からは
 *   導いていない（試験は記録を残さない）
 * - 取り除きを本人に知らせない。不正を疑う根拠を本人に渡さないため。悪質なら BAN がある
 *
 * @param now - 取り除いた時刻（`deleted_at`）
 * @returns 取り除いた記録と変わったもの。この id の有効な記録が無ければ null。
 *   存在しない id と取り除き済みを区別しない — どちらも何も書かないので、
 *   2 度押しで監査ログが二重に積まれない
 */
export async function removeChallengeResult(
  tx: TransactionClient,
  resultId: string,
  now: Date,
): Promise<RemovedChallengeResult | null> {
  // 1. 記録（有効なものだけ）
  const [result] = await tx
    .select({
      id: challengeResults.id,
      userId: challengeResults.userId,
      menuType: challengeResults.menuType,
      leaderboardKey: challengeResults.leaderboardKey,
      score: challengeResults.score,
      incorrectAnswers: challengeResults.incorrectAnswers,
      timeTaken: challengeResults.timeTaken,
      createdAt: challengeResults.createdAt,
    })
    .from(challengeResults)
    .where(and(eq(challengeResults.id, resultId), liveChallengeResult()))
    .for("update");

  if (!result) return null;

  const { userId, menuType, leaderboardKey } = result;
  const bestScope = and(
    eq(challengeBestScores.userId, userId),
    eq(challengeBestScores.menuType, menuType),
    eq(challengeBestScores.leaderboardKey, leaderboardKey),
  );

  // 2. 書く前に自己ベストの行をロックする（TSDoc）
  const [bestRow] = await tx
    .select({
      score: challengeBestScores.score,
      incorrectAnswers: challengeBestScores.incorrectAnswers,
      timeTaken: challengeBestScores.timeTaken,
    })
    .from(challengeBestScores)
    .where(bestScope)
    .for("update");
  const bestBefore: RankingValues | null = bestRow ?? null;

  // 3. 論理削除
  await tx
    .update(challengeResults)
    .set({ deletedAt: now })
    .where(eq(challengeResults.id, resultId));

  // 4. 残った最良の記録。同じ成績なら先に出したもの（最初に記録したときと同じ）
  const [next] = await tx
    .select({
      score: challengeResults.score,
      incorrectAnswers: challengeResults.incorrectAnswers,
      timeTaken: challengeResults.timeTaken,
      createdAt: challengeResults.createdAt,
    })
    .from(challengeResults)
    .where(
      and(
        eq(challengeResults.userId, userId),
        eq(challengeResults.menuType, menuType),
        eq(challengeResults.leaderboardKey, leaderboardKey),
        liveChallengeResult(),
      ),
    )
    .orderBy(...rankingOrder(challengeResults), asc(challengeResults.createdAt))
    .limit(1);

  // 5. 自己ベストを書き換える
  let bestAfter: RankingValues | null = null;
  if (next) {
    bestAfter = {
      score: next.score,
      incorrectAnswers: next.incorrectAnswers,
      timeTaken: next.timeTaken,
    };
    if (bestRow) {
      await tx
        .update(challengeBestScores)
        .set({
          ...bestAfter,
          achievedAt: next.createdAt,
          updatedAt: sql`now()`,
        })
        .where(bestScope);
    } else {
      // ロックする行が無い = 同じ土俵の最初の記録が並行して入りうる。主キーで
      // 落とさず、保存側と同じく「より上位なら更新」で決着させる
      await tx
        .insert(challengeBestScores)
        .values({
          userId,
          menuType,
          leaderboardKey,
          ...bestAfter,
          achievedAt: next.createdAt,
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
    }
  } else if (bestRow) {
    await tx.delete(challengeBestScores).where(bestScope);
  }

  // 6. EXP
  const expReversed = await reverseChallengeExp(tx, {
    userId,
    challengeResultId: resultId,
    removedAt: now,
  });

  return { ...result, bestBefore, bestAfter, expReversed };
}
