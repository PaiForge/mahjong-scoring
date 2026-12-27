import "server-only";

import type { JstDateRange } from "@/app/admin/_lib/date-range";
import { listAllAuthUsers } from "@/lib/supabase/list-all-auth-users";

import { type ActiveUserOverview, getActiveUsers } from "./active-users";
import type { DayRange } from "./date-utils";
import {
  type BucketTotals,
  type MetricSeries,
  bucketTotals,
  countByDate,
  isWithin,
  seriesFromCounts,
} from "./kpi-math";
import { getFirstPurchaseDates } from "./pro-buyers";
import {
  SIGNUP_METHODS,
  SIGNUP_PLATFORMS,
  SIGNUP_PROGRESSES,
  type SignupMethod,
  type SignupPlatform,
  type SignupProgress,
} from "./signup-buckets";
import { describeSignups, signupDateOf } from "./signups";

/** ダッシュボードの期間別の表示に出す数字 */
export interface DashboardOverview {
  readonly activeUsers: ActiveUserOverview;
  readonly newUsers: {
    readonly series: MetricSeries;
    readonly byProgress: readonly BucketTotals<SignupProgress>[];
    /** 登録を終えた人だけ */
    readonly byPlatform: readonly BucketTotals<SignupPlatform>[];
    readonly byMethod: readonly BucketTotals<SignupMethod>[];
  };
  readonly newProBuyers: MetricSeries;
}

/**
 * 選んだ期間の数字を、直前の期間の数字と一緒に集める
 * 期間別ダッシュボード取得
 *
 * Supabase Admin API は日付範囲で絞れないため、認証ユーザーは全員を取得して JS で
 * 期間に分ける。ユーザー名等の内訳は、どちらかの期間に登録した人の分だけを引く。
 *
 * // TODO: ユーザー数が ~5000 を超えたら DB レベルの集計に置き換える。
 *
 * @param period - 選んだ期間
 * @param previous - `period` の直前の期間（`previousPeriod`）
 * @param todayKey - 今日（JST）
 */
export async function getDashboardOverview(
  period: JstDateRange,
  previous: DayRange,
  todayKey: string,
): Promise<DashboardOverview> {
  const [allUsers, firstPurchaseDates] = await Promise.all([
    listAllAuthUsers(),
    getFirstPurchaseDates(),
  ]);
  const either = { startDate: previous.startDate, endDate: period.endDate };
  const recentUsers = allUsers.filter((user) =>
    isWithin(signupDateOf(user), either),
  );
  const signedUpInPeriod = new Set(
    recentUsers
      .filter((user) => isWithin(signupDateOf(user), period))
      .map((user) => user.id),
  );
  const [signups, activeUsers] = await Promise.all([
    describeSignups(recentUsers),
    getActiveUsers(period, previous, signedUpInPeriod, todayKey),
  ]);

  return {
    activeUsers,
    newUsers: {
      series: seriesFromCounts(
        countByDate(signups.map((signup) => signup.date)),
        period,
        previous,
      ),
      byProgress: bucketTotals(
        signups.map(({ progress, date }) => ({ bucket: progress, date })),
        SIGNUP_PROGRESSES,
        period,
        previous,
      ),
      byPlatform: bucketTotals(
        signups.flatMap(({ platform, date }) =>
          platform === undefined ? [] : [{ bucket: platform, date }],
        ),
        SIGNUP_PLATFORMS,
        period,
        previous,
      ),
      byMethod: bucketTotals(
        signups.map(({ method, date }) => ({ bucket: method, date })),
        SIGNUP_METHODS,
        period,
        previous,
      ),
    },
    newProBuyers: seriesFromCounts(
      countByDate(firstPurchaseDates),
      period,
      previous,
    ),
  };
}
