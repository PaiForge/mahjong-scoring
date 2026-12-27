import "server-only";

import {
  and,
  count,
  countDistinct,
  gte,
  inArray,
  lt,
  lte,
  max,
  min,
  sql,
  sum,
} from "drizzle-orm";

import type { JstDateRange } from "@/app/admin/_lib/date-range";
import { withinRange } from "@/app/admin/_lib/within-range";
import { db, expEvents, profiles, userActivityDays } from "@/lib/db";

import {
  type ActiveUserStats,
  type UserActivity,
  buildActiveUserStats,
  mostActiveUsers,
} from "./active-user-stats";
import type { DayRange } from "./date-utils";

/** ダッシュボードに名前を出す、よく使っている人の人数 */
const TOP_USERS = 10;

/** よく使っている人 1 人 */
export interface TopActiveUser extends UserActivity {
  /** ユーザー名の設定を終えていなければ undefined */
  readonly username: string | undefined;
  /** 期間内に得た EXP（取り消し分を差し引いた値） */
  readonly expEarned: number;
}

/** 期間内のアクティブユーザーの数字と、よく使っている人 */
export interface ActiveUserOverview extends ActiveUserStats {
  readonly topUsers: readonly TopActiveUser[];
}

/**
 * 期間内のアクティブユーザーを、直前の期間と比べられる形で数える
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
 * @design 集計は DB に任せ、1 日 1 行・1 人 1 行まで畳んで受け取る
 * (a) 日ごとの人数（主キーが 1 人 1 日 1 行なので行数 = 人数）、(b) 1 人ごとの日数、
 * (c) 表の最初の日。(a) を足しても期間内の人数にはならない（同じ人が複数の日に居る）
 * ので (b) から数える。行を全部取ってアプリで数えると、人数 × 日数の行を毎回運ぶ。
 * 2 つの期間は隣り合うので 1 つの範囲で読み、後から分ける。
 *
 * 失敗は握りつぶさず throw のまま返す（「0 人」と「取得失敗」を取り違えない）。
 *
 * @param period - 選んだ期間
 * @param previous - `period` の直前の期間（`previousPeriod`）
 * @param signedUpInPeriod - 期間内に登録した人の ID
 * @param todayKey - 今日（JST）
 */
export async function getActiveUsers(
  period: JstDateRange,
  previous: DayRange,
  signedUpInPeriod: ReadonlySet<string>,
  todayKey: string,
): Promise<ActiveUserOverview> {
  const d = userActivityDays;
  const inEither = and(
    gte(d.day, previous.startDate),
    lte(d.day, period.endDate),
  );
  const [perDay, users, [first]] = await Promise.all([
    db
      .select({ day: d.day, count: count() })
      .from(d)
      .where(inEither)
      .groupBy(d.day),
    db
      .select({
        userId: d.userId,
        days: sql<number>`(count(*) filter (where ${gte(d.day, period.startDate)}))::int`,
        previousDays: sql<number>`(count(*) filter (where ${lt(d.day, period.startDate)}))::int`,
        lastDay: sql<string>`${max(d.day)}`,
      })
      .from(d)
      .where(inEither)
      .groupBy(d.userId),
    db.select({ day: min(d.day) }).from(d),
  ]);

  const stats = buildActiveUserStats({
    countsByDay: new Map(perDay.map((row) => [row.day, row.count])),
    users,
    period,
    previous,
    signedUpInPeriod,
    recordsSince: first?.day ?? undefined,
    todayKey,
  });
  return {
    ...stats,
    topUsers: await describeTopUsers(mostActiveUsers(users, TOP_USERS), period),
  };
}

/** よく使っている人に、ユーザー名と期間内の EXP を付ける */
async function describeTopUsers(
  users: readonly UserActivity[],
  period: JstDateRange,
): Promise<readonly TopActiveUser[]> {
  if (users.length === 0) return [];
  const ids = users.map((user) => user.userId);
  const [names, earned] = await Promise.all([
    db
      .select({ id: profiles.id, username: profiles.username })
      .from(profiles)
      .where(inArray(profiles.id, ids)),
    // 取り除いたチャレンジの EXP は負の行で打ち消されるので、件数ではなく合計を見る
    db
      .select({
        userId: expEvents.userId,
        amount: sum(expEvents.amount).mapWith(Number),
      })
      .from(expEvents)
      .where(
        and(
          inArray(expEvents.userId, ids),
          withinRange(expEvents.createdAt, period),
        ),
      )
      .groupBy(expEvents.userId),
  ]);
  const nameById = new Map(names.map((row) => [row.id, row.username]));
  const expById = new Map(earned.map((row) => [row.userId, row.amount]));
  return users.map((user) => ({
    ...user,
    username: nameById.get(user.userId),
    expEarned: expById.get(user.userId) ?? 0,
  }));
}

/** 期間内に 1 日でも使った人数（サマリーの「直近 28 日」） */
export async function countActiveUsers(range: DayRange): Promise<number> {
  const d = userActivityDays;
  const [row] = await db
    .select({ count: countDistinct(d.userId) })
    .from(d)
    .where(and(gte(d.day, range.startDate), lte(d.day, range.endDate)));
  return row?.count ?? 0;
}
