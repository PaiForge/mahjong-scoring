import { type DailyCount, fillDateRange } from "./aggregate-by-day";
import type { DayRange } from "./date-utils";
import { type MetricSeries, type PeriodTotals, averageOf } from "./kpi-math";

/** 1 人が両方の期間に使った日数 */
export interface UserActivity {
  readonly userId: string;
  /** 選んだ期間に使った日数 */
  readonly days: number;
  /** 直前の期間に使った日数 */
  readonly previousDays: number;
  /** 両方の期間を通して最後に使った日（YYYY-MM-DD、JST） */
  readonly lastDay: string;
}

/**
 * 使った日数の区分（1 日 / 2〜3 日 / 4〜7 日 / 8 日以上）
 * 利用日数区分
 *
 * 期間の長さに合わせて伸び縮みさせない。既定の 28 日なら「週 1 回未満 / 週 1 回ほど /
 * 週 2 回ほど / それ以上」と読める。期間を変えるたびに区分の意味が変わると比べられない。
 */
export const FREQUENCY_BUCKETS = ["d1", "d2to3", "d4to7", "d8plus"] as const;
export type FrequencyBucket = (typeof FREQUENCY_BUCKETS)[number];

/**
 * 直前の期間と比べた利用者の入れ替わり
 * 利用者の入れ替わり
 *
 * - `new` — 期間内に登録して使った
 * - `retained` — 両方の期間で使った
 * - `returned` — 登録は期間より前で、直前の期間には使っていない（初めて使った人も含む）
 * - `churned` — 直前の期間だけ使った
 *
 * 前の 3 つの合計が期間内のアクティブユーザー数になる。
 */
export interface LifecycleCounts {
  readonly new: number;
  readonly retained: number;
  readonly returned: number;
  readonly churned: number;
}

/** 期間内のアクティブユーザーの数字 */
export interface ActiveUserStats {
  readonly series: MetricSeries;
  /**
   * 1 日あたりの平均 ÷ 期間内の人数（0〜1）。全員が毎日使えば 1。
   * 誰も使っていなければ undefined
   */
  readonly stickiness: number | undefined;
  /** 使った日数ごとの人数（`FREQUENCY_BUCKETS` の順） */
  readonly frequency: readonly (PeriodTotals & {
    readonly bucket: FrequencyBucket;
  })[];
  /** 直前の期間が記録の開始日より前にかかるなら undefined（不在だったと言えない） */
  readonly lifecycle: LifecycleCounts | undefined;
  /** 記録の開始日（YYYY-MM-DD、JST）。まだ 1 行も無ければ undefined */
  readonly recordsSince: string | undefined;
}

/** 使った日数（1 以上）の区分 */
export function frequencyBucketOf(days: number): FrequencyBucket {
  if (days <= 1) return "d1";
  if (days <= 3) return "d2to3";
  if (days <= 7) return "d4to7";
  return "d8plus";
}

/**
 * 集計済みの行から、期間内のアクティブユーザーの数字を組み立てる
 * アクティブユーザー集計
 *
 * @description
 * 「アクティブ」の定義（どの操作を数えるか）は書き込み側（`lib/activity-days/record.ts`）
 * にある。ここは数え終わった行を期間に並べるだけの純粋関数で、現在時刻も DB も読まない。
 *
 * @design 記録の無い日は「0 人」ではなく「不明」として落とす
 * 利用した日の記録は `recordsSince` から始まる。それより前の日を 0 人で描くと、記録の
 * 開始が利用の急増に見え、平均も実際より低く出る。同じ理由で、今日より後の日（期間の
 * 終了日を未来にしたとき）も落とす。落とした日はグラフにも平均の分母にも入らない。
 *
 * @design 直前の期間が記録の開始日より前にかかるなら比べない
 * 一部しか記録の無い期間との差は、伸びに見える。人数は 0、日ごとの人数は空にする
 * （画面は「比較なし」と出す）。
 *
 * @param input.countsByDay - 日（YYYY-MM-DD、JST）ごとの人数。両方の期間の分
 * @param input.users - どちらかの期間に使った人
 * @param input.signedUpInPeriod - 期間内に登録した人の ID
 * @param input.recordsSince - 記録の開始日。まだ 1 行も無ければ undefined
 * @param input.todayKey - 今日（JST）
 */
export function buildActiveUserStats({
  countsByDay,
  users,
  period,
  previous,
  signedUpInPeriod,
  recordsSince,
  todayKey,
}: {
  readonly countsByDay: ReadonlyMap<string, number>;
  readonly users: readonly UserActivity[];
  readonly period: DayRange;
  readonly previous: DayRange;
  readonly signedUpInPeriod: ReadonlySet<string>;
  readonly recordsSince: string | undefined;
  readonly todayKey: string;
}): ActiveUserStats {
  // YYYY-MM-DD は文字列の大小が日付の前後と一致する
  const comparable =
    recordsSince !== undefined && previous.startDate >= recordsSince;
  const active = users.filter((user) => user.days > 0);
  const before = comparable
    ? users.filter((user) => user.previousDays > 0)
    : [];
  const daily = recordedDays(countsByDay, period, recordsSince, todayKey);
  const averagePerDay = averageOf(daily);

  return {
    series: {
      total: active.length,
      previousTotal: before.length,
      averagePerDay,
      daily,
      previousDaily: comparable
        ? recordedDays(countsByDay, previous, recordsSince, todayKey)
        : [],
    },
    stickiness:
      active.length === 0 || averagePerDay === undefined
        ? undefined
        : averagePerDay / active.length,
    frequency: FREQUENCY_BUCKETS.map((bucket) => ({
      bucket,
      total: active.filter((user) => frequencyBucketOf(user.days) === bucket)
        .length,
      previousTotal: before.filter(
        (user) => frequencyBucketOf(user.previousDays) === bucket,
      ).length,
    })),
    lifecycle: comparable ? lifecycleOf(users, signedUpInPeriod) : undefined,
    recordsSince,
  };
}

/** 期間のうち、記録のある日（記録の開始日から今日まで）の人数 */
function recordedDays(
  countsByDay: ReadonlyMap<string, number>,
  range: DayRange,
  recordsSince: string | undefined,
  todayKey: string,
): readonly DailyCount[] {
  if (recordsSince === undefined) return [];
  const first = range.startDate > recordsSince ? range.startDate : recordsSince;
  const last = range.endDate < todayKey ? range.endDate : todayKey;
  return first > last ? [] : fillDateRange(first, last, new Map(countsByDay));
}

function lifecycleOf(
  users: readonly UserActivity[],
  signedUpInPeriod: ReadonlySet<string>,
): LifecycleCounts {
  const active = users.filter((user) => user.days > 0);
  // 登録したばかりかを先に見る。期間内に登録した人は「継続」「復帰」に入れない
  const existing = active.filter((user) => !signedUpInPeriod.has(user.userId));
  const retained = existing.filter((user) => user.previousDays > 0).length;
  return {
    new: active.length - existing.length,
    retained,
    returned: existing.length - retained,
    churned: users.length - active.length,
  };
}

/**
 * 期間内に使った日数の多い順に `limit` 人を選ぶ
 * 利用日数上位
 *
 * 同じ日数なら最後に使った日が新しい順、それも同じなら ID 順（表示のたびに順が
 * 入れ替わらないように）。
 */
export function mostActiveUsers(
  users: readonly UserActivity[],
  limit: number,
): readonly UserActivity[] {
  return users
    .filter((user) => user.days > 0)
    .toSorted(
      (a, b) =>
        b.days - a.days ||
        b.lastDay.localeCompare(a.lastDay) ||
        a.userId.localeCompare(b.userId),
    )
    .slice(0, limit);
}
