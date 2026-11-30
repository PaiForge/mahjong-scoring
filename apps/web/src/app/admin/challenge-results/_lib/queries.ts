import "server-only";

import { and, count, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";

import {
  challengeResults,
  db,
  moderationActions,
  profiles,
  type ChallengeResult,
} from "@/lib/db";
import { liveChallengeResult } from "@/lib/db/challenge-results-visibility";
import { rankingOrder } from "@/lib/db/ranking-order";
import { DEFAULT_PAGE_SIZE, resolvePagination } from "@/lib/pagination";

import { ModerationActionKind } from "../../users/_lib/moderation";

/**
 * 一覧に出す記録の状態
 *
 * - `live` — 有効な記録（既定）
 * - `removed` — 管理者が取り除いた記録
 * - `all` — 両方
 */
export const CHALLENGE_RESULT_STATUSES = ["live", "removed", "all"] as const;
export type ChallengeResultStatus = (typeof CHALLENGE_RESULT_STATUSES)[number];

/**
 * 一覧の並び順
 *
 * - `recent` — 新しい順（既定）
 * - `score` — ランキングと同じ順（正答の多い順 → ミスの少ない順 → 時間の短い順）
 * - `pace` — 1 問あたりの秒数の短い順。速すぎる記録が先頭に来る
 */
export const CHALLENGE_RESULT_SORTS = ["recent", "score", "pace"] as const;
export type ChallengeResultSort = (typeof CHALLENGE_RESULT_SORTS)[number];

/** 一覧の絞り込み */
export interface ChallengeResultListFilters {
  readonly menuType: string | undefined;
  /** `menuType` が無ければ無視する（バリアントは練習の中でだけ意味を持つ） */
  readonly leaderboardKey: string | undefined;
  /** undefined は絞り込まない。空配列は「誰にも当たらなかった」 */
  readonly userIds: readonly string[] | undefined;
  /**
   * 1 問あたりの秒数（`time_taken / (score + incorrect_answers)`）の上限。
   * undefined は上限なし。解答の無い記録はペースを持たないので当たらない
   */
  readonly maxPaceSeconds: number | undefined;
  readonly status: ChallengeResultStatus;
  readonly sort: ChallengeResultSort;
}

/** 取り除いた記録の、監査ログの最新の 1 件 */
export interface ChallengeResultRemoval {
  readonly reason: string | null;
  readonly removedAt: Date;
}

/** 一覧の 1 行 */
export type ChallengeResultListRow = ChallengeResult & {
  /** プロフィールが無い（登録の途中・退会の途中）なら undefined */
  readonly username: string | undefined;
  /** 取り除いた記録で監査ログが見つかったときだけ */
  readonly removal: ChallengeResultRemoval | undefined;
};

/** 一覧の 1 ページ */
export interface ChallengeResultListPage {
  readonly rows: readonly ChallengeResultListRow[];
  readonly totalCount: number;
  readonly currentPage: number;
  readonly totalPages: number;
}

/** 記録が答えた数。どの解答も正答かミスのどちらか */
const answered = sql`(${challengeResults.score} + ${challengeResults.incorrectAnswers})`;

function buildWhere(filters: ChallengeResultListFilters): SQL | undefined {
  const conditions: SQL[] = [];

  if (filters.status === "live") conditions.push(liveChallengeResult());
  if (filters.status === "removed") {
    conditions.push(isNotNull(challengeResults.deletedAt));
  }

  if (filters.menuType) {
    conditions.push(eq(challengeResults.menuType, filters.menuType));
    if (filters.leaderboardKey) {
      conditions.push(
        eq(challengeResults.leaderboardKey, filters.leaderboardKey),
      );
    }
  }

  if (filters.userIds) {
    conditions.push(inArray(challengeResults.userId, [...filters.userIds]));
  }

  if (filters.maxPaceSeconds !== undefined) {
    // 割らずに掛けて比べる。解答 0 の記録は `> 0` の側で落ちる
    conditions.push(
      sql`${answered} > 0 AND ${challengeResults.timeTaken} <= ${filters.maxPaceSeconds}::float8 * ${answered}`,
    );
  }

  return conditions.length > 0 ? and(...conditions) : undefined;
}

/**
 * 並びの式。どの並びも最後に id を置き、同じ値の行がページをまたいで
 * 入れ替わらないようにする。`pace` は解答 0 の記録（ペースが無い）を最後に置く
 */
function buildOrderBy(sort: ChallengeResultSort): SQL[] {
  if (sort === "score") {
    return [...rankingOrder(challengeResults), desc(challengeResults.id)];
  }
  if (sort === "pace") {
    return [
      sql`${challengeResults.timeTaken}::float8 / NULLIF(${answered}, 0) ASC NULLS LAST`,
      desc(challengeResults.score),
      desc(challengeResults.id),
    ];
  }
  return [desc(challengeResults.createdAt), desc(challengeResults.id)];
}

/**
 * 管理画面の記録の一覧の 1 ページを読む
 * チャレンジ記録一覧取得
 *
 * @design 取り除いた記録も読む
 * 他の `challenge_results` の読み出しと違い、`status` が `live` のときだけ
 * `liveChallengeResult()` を通す。この一覧は取り除くためだけでなく、取り除いた
 * 記録を見返すためにもある。
 *
 * @design 横に並べる情報はページの行がそろってから 1 クエリずつ引く
 * 行 → ユーザー名・取り除きの監査ログ、の順。何行のページでも往復の回数は同じ。
 * 一覧と件数は同じ WHERE を使う（件数が見える行数とずれないように）。
 *
 * 既知のトレードオフ（実測なし）: `score` / `pace` の並びと `pace` の上限を
 * 全件に効かせるインデックスは無い。管理者だけが開く一覧なので足していない。
 *
 * @param requestedPage - 要求されたページ（範囲外は丸める）
 */
export async function fetchChallengeResultListPage(
  filters: ChallengeResultListFilters,
  requestedPage: number,
): Promise<ChallengeResultListPage> {
  if (filters.userIds?.length === 0) {
    const empty = resolvePagination(requestedPage, 0, DEFAULT_PAGE_SIZE);
    return {
      rows: [],
      totalCount: 0,
      currentPage: empty.currentPage,
      totalPages: empty.totalPages,
    };
  }

  const where = buildWhere(filters);

  const [countRow] = await db
    .select({ count: count() })
    .from(challengeResults)
    .where(where);
  const totalCount = countRow?.count ?? 0;
  const { currentPage, totalPages, limit, offset } = resolvePagination(
    requestedPage,
    totalCount,
    DEFAULT_PAGE_SIZE,
  );

  const results = await db
    .select()
    .from(challengeResults)
    .where(where)
    .orderBy(...buildOrderBy(filters.sort))
    .limit(limit)
    .offset(offset);

  return {
    rows: await attachDetails(results),
    totalCount,
    currentPage,
    totalPages,
  };
}

async function attachDetails(
  results: readonly ChallengeResult[],
): Promise<ChallengeResultListRow[]> {
  if (results.length === 0) return [];

  const userIds = [...new Set(results.map((r) => r.userId))];
  const removedIds = results
    .filter((r) => r.deletedAt !== null)
    .map((r) => r.id);

  const [rowProfiles, removals] = await Promise.all([
    db
      .select({ id: profiles.id, username: profiles.username })
      .from(profiles)
      .where(inArray(profiles.id, userIds)),
    removedIds.length > 0
      ? db
          .select({
            resultId: sql<string>`${moderationActions.metadata}->>'challengeResultId'`,
            reason: moderationActions.reason,
            createdAt: moderationActions.createdAt,
          })
          .from(moderationActions)
          .where(
            and(
              eq(
                moderationActions.action,
                ModerationActionKind.DeleteChallengeResult,
              ),
              inArray(moderationActions.targetId, userIds),
              sql`${moderationActions.metadata}->>'challengeResultId' IN ${removedIds}`,
            ),
          )
          .orderBy(desc(moderationActions.createdAt))
      : Promise.resolve([]),
  ]);

  const usernameById = new Map(rowProfiles.map((p) => [p.id, p.username]));
  // 新しい順に並べたので、記録ごとに最初に見たものが最新
  const removalByResult = new Map<string, ChallengeResultRemoval>();
  for (const removal of removals) {
    if (!removalByResult.has(removal.resultId)) {
      removalByResult.set(removal.resultId, {
        reason: removal.reason,
        removedAt: removal.createdAt,
      });
    }
  }

  return results.map((r) => ({
    ...r,
    username: usernameById.get(r.userId) ?? undefined,
    removal: r.deletedAt === null ? undefined : removalByResult.get(r.id),
  }));
}
