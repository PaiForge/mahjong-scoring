/**
 * チャレンジ結果クエリ
 *
 * マイページのチャレンジ履歴で使用するデータ取得関数群。
 * Server Action からもサーバーコンポーネントからも呼び出せるプレーン関数。
 */

import { DEFAULT_TABLE_FORMAT } from "@mahjong-scoring/core";
import { and, count, desc, eq, gte, lt, notInArray } from "drizzle-orm";

import { db } from "@/lib/db";
import { liveChallengeResult } from "@/lib/db/challenge-results-visibility";
import {
  DEFAULT_PAGE_SIZE,
  getPaginationData,
  resolvePagination,
  type Page,
} from "@/lib/pagination";

import {
  isPracticeMenuType,
  isPracticeVariant,
} from "@mahjong-scoring/features/practice-menu-types";
import { challengeResults } from "@/lib/db/schema";

import {
  EXCLUDED_MENU_TYPES,
  toRecordBoards,
} from "@mahjong-scoring/features/my-record/menu-scope";
import type { ChallengeAttempt } from "@mahjong-scoring/features/my-record/types";
import type { PracticeBoard } from "@mahjong-scoring/features/practice-menu-types";

/**
 * マイレコードが扱う対局の形式（四麻だけ）に絞る条件
 * マイレコードの対局の形式
 *
 * 画面もアプリ向け API も形式を表す項目を持たないので、三麻の記録を混ぜると
 * 四麻の推移・平均・自己ベスト・全履歴に見分けのつかない行が入る。このファイルの
 * クエリはすべてここを通す。三麻のマイレコードを出すときは、形式を引数にする。
 */
function inMyRecordTableFormat() {
  return eq(challengeResults.tableFormat, DEFAULT_TABLE_FORMAT);
}

/** ChallengeAttempt の組み立てに使う challenge_results の列 */
const CHALLENGE_ATTEMPT_COLUMNS = {
  id: challengeResults.id,
  menuType: challengeResults.menuType,
  leaderboardKey: challengeResults.leaderboardKey,
  score: challengeResults.score,
  incorrectAnswers: challengeResults.incorrectAnswers,
  createdAt: challengeResults.createdAt,
};

type ChallengeAttemptRow = Pick<
  typeof challengeResults.$inferSelect,
  keyof typeof CHALLENGE_ATTEMPT_COLUMNS
>;

/**
 * ページネーション付きでチャレンジ結果を取得する
 * チャレンジ結果ページネーション取得
 *
 * 範囲外のページ（3 件しかないのに `?page=9`）は最後のページに丸め、
 * `currentPage` に丸めた後のページ番号を返す。
 */
export async function getChallengeResultsPaginated(
  userId: string,
  page: number = 1,
  board?: PracticeBoard,
): Promise<Page<ChallengeAttempt>> {
  const conditions = [
    eq(challengeResults.userId, userId),
    notInArray(challengeResults.menuType, EXCLUDED_MENU_TYPES),
    inMyRecordTableFormat(),
    liveChallengeResult(),
  ];
  if (board) {
    conditions.push(
      eq(challengeResults.menuType, board.menuType),
      eq(challengeResults.leaderboardKey, board.variant),
    );
  }

  const whereClause = and(...conditions);

  const selectRows = (offset: number, limit: number) =>
    db
      .select(CHALLENGE_ATTEMPT_COLUMNS)
      .from(challengeResults)
      .where(whereClause)
      .orderBy(desc(challengeResults.createdAt))
      .limit(limit)
      .offset(offset);

  // 件数と行は並行して引く（ほとんどの要求は範囲内で、往復が 1 回で済む）。
  // 行の取得に要る limit / offset は要求されたページから先に出す。範囲外の
  // ページだったと件数で分かったら、丸めたページの行を引き直す — そのまま
  // 返すと OFFSET の先の空配列を掴み、表示だけ丸めた「記録なし」になる
  const requested = getPaginationData(page, 0, DEFAULT_PAGE_SIZE);
  const [[countResult], requestedRows] = await Promise.all([
    db.select({ count: count() }).from(challengeResults).where(whereClause),
    selectRows(requested.offset, requested.limit),
  ]);
  const { totalPages, currentPage, limit, offset } = resolvePagination(
    page,
    countResult?.count ?? 0,
    DEFAULT_PAGE_SIZE,
  );

  const rows =
    currentPage === requested.currentPage
      ? requestedRows
      : await selectRows(offset, limit);

  return { items: toChallengeAttempts(rows), totalPages, currentPage };
}

/**
 * Drizzle の行データを ChallengeAttempt に変換する
 * チャレンジ行変換
 *
 * menu_type / leaderboard_key は varchar なので、レジストリから外れた過去の
 * 値（消した練習・消したバリアント）は読み飛ばす。
 */
function toChallengeAttempts(
  rows: readonly ChallengeAttemptRow[],
): ChallengeAttempt[] {
  return rows.flatMap((row) => {
    if (!isPracticeMenuType(row.menuType)) return [];
    if (!isPracticeVariant(row.menuType, row.leaderboardKey)) return [];
    return [
      {
        id: row.id,
        menuType: row.menuType,
        variant: row.leaderboardKey,
        score: row.score,
        incorrectAnswers: row.incorrectAnswers,
        createdAt: row.createdAt,
      },
    ];
  });
}

/**
 * 指定範囲のチャレンジを取得するヘルパー
 * チャレンジ範囲取得
 */
async function queryAttemptsByRange(
  userId: string,
  board: PracticeBoard,
  range: { start: Date; end: Date },
): Promise<ChallengeAttempt[]> {
  const rows = await db
    .select(CHALLENGE_ATTEMPT_COLUMNS)
    .from(challengeResults)
    .where(
      and(
        eq(challengeResults.userId, userId),
        eq(challengeResults.menuType, board.menuType),
        eq(challengeResults.leaderboardKey, board.variant),
        inMyRecordTableFormat(),
        gte(challengeResults.createdAt, range.start),
        lt(challengeResults.createdAt, range.end),
        liveChallengeResult(),
      ),
    )
    .orderBy(desc(challengeResults.createdAt));

  return toChallengeAttempts(rows);
}

/**
 * 指定した土俵・期間のチャレンジ一覧を取得する
 * チャレンジ取得
 */
export async function fetchChallengeAttempts(
  userId: string,
  board: PracticeBoard,
  currentRangeStart: Date,
  currentRangeEnd: Date,
  previousRangeStart: Date,
  previousRangeEnd: Date,
): Promise<{
  current: ChallengeAttempt[];
  previous: ChallengeAttempt[];
}> {
  const currentRange = { start: currentRangeStart, end: currentRangeEnd };
  const previousRange = { start: previousRangeStart, end: previousRangeEnd };

  const [currentRows, previousRows] = await Promise.all([
    queryAttemptsByRange(userId, board, currentRange),
    queryAttemptsByRange(userId, board, previousRange),
  ]);

  return {
    current: currentRows,
    previous: previousRows,
  };
}

/**
 * ユーザーが記録を持つ土俵（練習種別 × バリアント）の一覧を返す
 * 利用可能土俵取得
 *
 * 行の検証と並び順（練習一覧と同じ）は `toRecordBoards` が決める。
 */
export async function fetchAvailableBoards(
  userId: string,
): Promise<PracticeBoard[]> {
  const rows = await db
    .selectDistinct({
      menuType: challengeResults.menuType,
      leaderboardKey: challengeResults.leaderboardKey,
    })
    .from(challengeResults)
    .where(
      and(
        eq(challengeResults.userId, userId),
        notInArray(challengeResults.menuType, EXCLUDED_MENU_TYPES),
        inMyRecordTableFormat(),
        liveChallengeResult(),
      ),
    );

  return toRecordBoards(rows);
}
