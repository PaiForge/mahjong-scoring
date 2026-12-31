import { unstable_cache } from "next/cache";

import { DEFAULT_TABLE_FORMAT } from "@mahjong-scoring/core";
import {
  recordBoardKey,
  type RecordBoard,
} from "@mahjong-scoring/features/challenge/record-board";
import {
  LEADERBOARD_BOARDS,
  type LeaderboardPeriod,
} from "@mahjong-scoring/features/leaderboard/boards";
import type { PracticeBoard } from "@mahjong-scoring/features/practice-menu-types";

import {
  LEADERBOARD_CACHE_TAG,
  LEADERBOARD_REVALIDATE_SECONDS,
  leaderboardBoardCacheTag,
} from "../cache-tags";
import { logExternalError } from "../log-error";

import { getQueriesForPeriod } from "./period-queries";

/**
 * ユーザーランク情報
 * ランキング一覧の行に添える、その土俵での本人の順位
 */
export interface UserRankInfo extends PracticeBoard {
  readonly rank: number;
}

/**
 * ユーザーの全土俵（練習 × バリアント）における順位を一括取得する
 * ユーザーランク一括取得
 *
 * web のランキング一覧とアプリ向け API で共有する。順位の無い土俵は含めない。
 * どちらの一覧も四麻の土俵だけを並べるので、四麻の順位だけを引く。
 *
 * 土俵ごとの取得が失敗しても他の土俵のランクは返す（1 つの土俵の障害で
 * 一覧全体のランク表示を消さない）。失敗は土俵のキー付きで記録し、その
 * 土俵は「ランクなし」として落とす。
 *
 * キャッシュは土俵ごとに持ち、失敗はキャッシュの外で捕まえる。
 * `unstable_cache` は投げた回を保存しないので、一時的な DB 障害が
 * 「ランクなし」として 5 分間残らない。
 *
 * @param userId - 本人の ID
 * @param period - 期間
 * @param now - 期間（月間の対象月）を決める時刻
 */
export async function getUserRanks(
  userId: string,
  period: LeaderboardPeriod,
  now: Date = new Date(),
): Promise<readonly UserRankInfo[]> {
  const { getUserRankedRow, cacheKey } = getQueriesForPeriod(period, now);

  const fetchRank = async (
    practiceBoard: PracticeBoard,
  ): Promise<UserRankInfo | undefined> => {
    const board: RecordBoard = {
      ...practiceBoard,
      tableFormat: DEFAULT_TABLE_FORMAT,
    };
    try {
      const rank = await unstable_cache(
        async () => {
          const row = await getUserRankedRow(
            userId,
            board.menuType,
            board.variant,
            board.tableFormat,
          );
          return row?.rank;
        },
        ["user-rank", userId, cacheKey, recordBoardKey(board)],
        {
          revalidate: LEADERBOARD_REVALIDATE_SECONDS,
          tags: [LEADERBOARD_CACHE_TAG, leaderboardBoardCacheTag(board)],
        },
      )();
      return rank === undefined ? undefined : { ...practiceBoard, rank };
    } catch (error) {
      logExternalError(
        "getUserRanks",
        `${recordBoardKey(board)}: failed to fetch user rank`,
        error,
      );
      return undefined;
    }
  };

  const ranks = await Promise.all(LEADERBOARD_BOARDS.map(fetchRank));
  return ranks.filter((rank) => rank !== undefined);
}
