import "server-only";

import { listAllAuthUsers } from "@/lib/supabase/list-all-auth-users";

import { countActiveUsers } from "./active-users";
import type { DayRange } from "./date-utils";
import { countProBuyers } from "./pro-buyers";
import {
  SIGNUP_METHODS,
  SIGNUP_PLATFORMS,
  SIGNUP_PROGRESSES,
  type SignupMethod,
  type SignupPlatform,
  type SignupProgress,
} from "./signup-buckets";
import { describeSignups } from "./signups";

/** 内訳 1 行（区分と、今の時点の数） */
export interface BucketCount<K extends string> {
  readonly bucket: K;
  readonly count: number;
}

/** ダッシュボードのサマリーに出す、今の時点の数字 */
export interface DashboardSummaryData {
  /** `recent` に 1 日でも使った人数 */
  readonly recentlyActive: number;
  readonly users: {
    /** 退会した人を除く */
    readonly total: number;
    readonly byProgress: readonly BucketCount<SignupProgress>[];
    /** 登録を終えた人だけ */
    readonly byPlatform: readonly BucketCount<SignupPlatform>[];
    readonly byMethod: readonly BucketCount<SignupMethod>[];
  };
  readonly proBuyers: { readonly active: number; readonly ever: number };
}

/**
 * 今の時点の累計を集める
 * サマリー取得
 *
 * @param recent - 「アクティブ」を数える直近の期間。累計で数えるとほぼ全員になるので、
 *   アクティブユーザーだけは期間を持つ
 * @param now - 「今」として扱う時刻（Pro の期限と比べる）
 */
export async function getDashboardSummary(
  recent: DayRange,
  now: Date,
): Promise<DashboardSummaryData> {
  const [signups, recentlyActive, proBuyers] = await Promise.all([
    listAllAuthUsers().then(describeSignups),
    countActiveUsers(recent),
    countProBuyers(now),
  ]);
  const members = signups.filter((signup) => !signup.withdrawn);

  return {
    recentlyActive,
    users: {
      total: members.length,
      byProgress: countEach(
        SIGNUP_PROGRESSES,
        members.map((signup) => signup.progress),
      ),
      byPlatform: countEach(
        SIGNUP_PLATFORMS,
        members.map((signup) => signup.platform),
      ),
      byMethod: countEach(
        SIGNUP_METHODS,
        members.map((signup) => signup.method),
      ),
    },
    proBuyers,
  };
}

/** 区分ごとの数（0 件の区分も `buckets` の順で返す） */
function countEach<K extends string>(
  buckets: readonly K[],
  values: readonly (K | undefined)[],
): readonly BucketCount<K>[] {
  return buckets.map((bucket) => ({
    bucket,
    count: values.filter((value) => value === bucket).length,
  }));
}
