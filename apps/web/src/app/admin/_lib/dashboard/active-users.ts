import "server-only";

import { and, count, countDistinct, gte, lte, min } from "drizzle-orm";

import { db, userActivityDays } from "@/lib/db";

import {
  type ActiveUserStats,
  buildActiveUserStats,
} from "./active-user-stats";

/**
 * 期間内のアクティブユーザー（日ごとの人数・期間内の人数・平均）を数える
 * アクティブユーザー取得
 *
 * @description
 * 表 `user_activity_days`（1 行 = 1 人が何かの機能を使った 1 日）だけを読む。どの操作を
 * 「使った」と数えるかは書き込み側（`lib/activity-days/record.ts`）、記録の無い日の
 * 扱いは {@link buildActiveUserStats}。
 *
 * 管理者・開発用アカウントの利用も数に入る（除いていない）。退会した人は、退会の工程が
 * 行を消すので過去の日の人数からも抜ける。
 *
 * @design 集計は DB に任せ、3 つの小さなクエリを並べて投げる
 * (a) 日ごとの人数（主キーが 1 人 1 日 1 行なので行数 = 人数）、(b) 期間内の異なる
 * 人数、(c) 表の最初の日。(a) を足しても (b) にはならない（同じ人が複数の日に居る）
 * ので別に数える。行を全部取ってアプリで数えると、人数 × 日数の行を毎回運ぶ。
 *
 * 失敗は握りつぶさず throw のまま返す（「0 人」と「取得失敗」を取り違えない）。
 *
 * @param startDate - 開始日（YYYY-MM-DD、JST）
 * @param endDate - 終了日（YYYY-MM-DD、JST、この日を含む）
 * @param todayKey - 今日（JST）
 */
export async function getActiveUsers(
  startDate: string,
  endDate: string,
  todayKey: string,
): Promise<ActiveUserStats> {
  const d = userActivityDays;
  const inPeriod = and(gte(d.day, startDate), lte(d.day, endDate));
  const [perDay, [unique], [first]] = await Promise.all([
    db
      .select({ day: d.day, count: count() })
      .from(d)
      .where(inPeriod)
      .groupBy(d.day),
    db
      .select({ count: countDistinct(d.userId) })
      .from(d)
      .where(inPeriod),
    db.select({ day: min(d.day) }).from(d),
  ]);
  return buildActiveUserStats(
    new Map(perDay.map((row) => [row.day, row.count])),
    unique?.count ?? 0,
    { startDate, endDate },
    first?.day ?? undefined,
    todayKey,
  );
}
