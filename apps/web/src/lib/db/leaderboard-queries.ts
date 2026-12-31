import { and, eq, gte, sql } from "drizzle-orm";

import type { TableFormat } from "@mahjong-scoring/core";
import { jstStartOfMonth } from "@mahjong-scoring/features/jst";

import { liveChallengeResult } from "./challenge-results-visibility";
import { db } from "./index";
import { visibleOnLeaderboard } from "./leaderboard-visibility";
import { rankingOrder } from "./ranking-order";
import { challengeBestScores, challengeResults, profiles } from "./schema";

/**
 * リーダーボード行
 * ランキング表示用の1行分のデータ
 */
interface LeaderboardRow {
  readonly userId: string;
  readonly username: string;
  readonly score: number;
  readonly incorrectAnswers: number;
  readonly timeTaken: number;
  readonly displayName: string | undefined;
  readonly avatarUrl: string | undefined;
}

/**
 * ランク付きリーダーボード行
 * 順位情報を含むランキング表示用の1行分のデータ
 */
export interface RankedLeaderboardRow extends LeaderboardRow {
  readonly rank: number;
}

/**
 * リーダーボードページ
 * ページネーション付きランキング結果
 */
export interface LeaderboardPage {
  readonly rows: readonly LeaderboardRow[];
  readonly total: number;
}

/**
 * クエリ結果の行を LeaderboardRow へ正規化する
 * ランキング行正規化
 *
 * profiles 由来の nullable カラムを、公開型に合わせて undefined に寄せる。
 */
function toLeaderboardRow(row: {
  readonly userId: string;
  readonly username: string;
  readonly score: number;
  readonly incorrectAnswers: number;
  readonly timeTaken: number;
  readonly displayName: string | null;
  readonly avatarUrl: string | null;
}): LeaderboardRow {
  return {
    ...row,
    displayName: row.displayName ?? undefined,
    avatarUrl: row.avatarUrl ?? undefined,
  };
}

/**
 * `now` が属する月の開始日時（JST の 1 日 0:00）を返す
 * 月初日時取得
 *
 * `now` を引数で受け取る純粋関数。内部で現在時刻を読むと月の境界をテストで
 * 固定できず、同一リクエスト内の一覧取得と自分の順位取得が別々の「今」を
 * 見て月をまたぐ余地が残る（練習実績の期間集計も同じ理由で `now` を注入する）。
 *
 * 境界はアプリの他の「今月」（練習実績の期間・ヒートマップ）と同じく JST で
 * 切る（`jstStartOfMonth`）。JST の 1 日 0〜9 時も当月として集計する。
 *
 * @param now - 「今」として扱う時刻。呼び出し側で1回だけ `new Date()` して渡す
 */
export function startOfCurrentMonth(now: Date): Date {
  return jstStartOfMonth(now);
}

/**
 * 期間ランキングの母集団を絞る条件
 * 期間ランキング母集団
 *
 * 「当月の challenge_results をユーザーごとに最良1件」という母集団定義のうち、
 * 対象行の絞り込み部分の唯一の定義。Drizzle のクエリビルダから組む一覧取得と、
 * 生 SQL で ROW_NUMBER を回すユーザーランク取得の双方がここを通る
 * （期間の粒度を変えるときに片方だけ直す事故を防ぐ）。管理者が取り除いた記録
 * （{@link liveChallengeResult}）と、もう一方の対局の形式の記録もここで落とす。
 */
export function periodResultsWhere(
  menuType: string,
  leaderboardKey: string,
  tableFormat: TableFormat,
  periodStart: Date,
) {
  return and(
    eq(challengeResults.menuType, menuType),
    eq(challengeResults.leaderboardKey, leaderboardKey),
    eq(challengeResults.tableFormat, tableFormat),
    gte(challengeResults.createdAt, periodStart),
    liveChallengeResult(),
  );
}

// ---------------------------------------------------------------------------
// All-time ranking (from challenge_best_scores)
// ---------------------------------------------------------------------------

/**
 * 全期間ランキングの母集団を絞る条件
 * 全期間ランキング母集団
 *
 * profiles との結合を前提に、対象の練習・セグメント・対局の形式かつランキング
 * 非表示でないもの（BAN・退会も除く）へ絞る。一覧と件数で同じものを使う。
 */
function allTimeWhere(
  menuType: string,
  leaderboardKey: string,
  tableFormat: TableFormat,
) {
  return and(
    eq(challengeBestScores.menuType, menuType),
    eq(challengeBestScores.leaderboardKey, leaderboardKey),
    eq(challengeBestScores.tableFormat, tableFormat),
    visibleOnLeaderboard(),
  );
}

/**
 * 全期間ランキングを取得する
 * 全期間ランキング取得
 */
export async function getAllTimeRanking(
  menuType: string,
  leaderboardKey: string,
  tableFormat: TableFormat,
  offset: number,
  limit: number,
): Promise<LeaderboardPage> {
  const rows = await db
    .select({
      userId: challengeBestScores.userId,
      username: profiles.username,
      score: challengeBestScores.score,
      incorrectAnswers: challengeBestScores.incorrectAnswers,
      timeTaken: challengeBestScores.timeTaken,
      displayName: profiles.displayName,
      avatarUrl: profiles.avatarUrl,
    })
    .from(challengeBestScores)
    .innerJoin(profiles, eq(challengeBestScores.userId, profiles.id))
    .where(allTimeWhere(menuType, leaderboardKey, tableFormat))
    .orderBy(...rankingOrder(challengeBestScores))
    .offset(offset)
    .limit(limit);

  // 件数側も profiles を結合する。ランキング非表示の絞り込みが一覧にしか
  // 効いていないと total が実際の行数より多くなり、末尾に空ページができる。
  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(challengeBestScores)
    .innerJoin(profiles, eq(challengeBestScores.userId, profiles.id))
    .where(allTimeWhere(menuType, leaderboardKey, tableFormat));

  return {
    rows: rows.map(toLeaderboardRow),
    total: countRow?.count ?? 0,
  };
}

// ---------------------------------------------------------------------------
// Period ranking (from challenge_results with DISTINCT ON)
// ---------------------------------------------------------------------------

async function getPeriodRanking(
  menuType: string,
  leaderboardKey: string,
  tableFormat: TableFormat,
  periodStart: Date,
  offset: number,
  limit: number,
): Promise<LeaderboardPage> {
  const bestPerUser = db
    .selectDistinctOn([challengeResults.userId], {
      userId: challengeResults.userId,
      score: challengeResults.score,
      incorrectAnswers: challengeResults.incorrectAnswers,
      timeTaken: challengeResults.timeTaken,
    })
    .from(challengeResults)
    .where(
      periodResultsWhere(menuType, leaderboardKey, tableFormat, periodStart),
    )
    .orderBy(challengeResults.userId, ...rankingOrder(challengeResults))
    .as("best_per_user");

  const rows = await db
    .select({
      userId: bestPerUser.userId,
      username: profiles.username,
      score: bestPerUser.score,
      incorrectAnswers: bestPerUser.incorrectAnswers,
      timeTaken: bestPerUser.timeTaken,
      displayName: profiles.displayName,
      avatarUrl: profiles.avatarUrl,
    })
    .from(bestPerUser)
    .innerJoin(profiles, eq(bestPerUser.userId, profiles.id))
    .where(visibleOnLeaderboard())
    .orderBy(...rankingOrder(bestPerUser))
    .offset(offset)
    .limit(limit);

  // 件数側も同じ結合と絞り込みを通す（`getAllTimeRanking` と同じ理由）。
  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(bestPerUser)
    .innerJoin(profiles, eq(bestPerUser.userId, profiles.id))
    .where(visibleOnLeaderboard());

  return {
    rows: rows.map(toLeaderboardRow),
    total: countRow?.count ?? 0,
  };
}

/**
 * 月間ランキングを取得する
 * 月間ランキング取得
 *
 * @param now - 「今」として扱う時刻。同一リクエスト内で一覧と自分の順位が
 *   別々の「今」を見ないよう、呼び出し側で1回だけ生成して両方へ渡す
 *   （{@link startOfCurrentMonth} 参照）
 */
export async function getMonthlyRanking(
  menuType: string,
  leaderboardKey: string,
  tableFormat: TableFormat,
  offset: number,
  limit: number,
  now: Date,
): Promise<LeaderboardPage> {
  return getPeriodRanking(
    menuType,
    leaderboardKey,
    tableFormat,
    startOfCurrentMonth(now),
    offset,
    limit,
  );
}
