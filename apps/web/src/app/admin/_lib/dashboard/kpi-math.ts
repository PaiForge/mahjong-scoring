/**
 * ダッシュボードの KPI の計算
 * KPI 計算
 *
 * DB も現在時刻も読まない純粋関数だけを置く。カードを描くクライアント
 * コンポーネントも読むため、`server-only` のモジュールを import しない。
 */
import { type DailyCount, fillDateRange } from "./aggregate-by-day";
import type { DayRange } from "./date-utils";

/** 選んだ期間の数と、直前の期間の数 */
export interface PeriodTotals {
  readonly total: number;
  readonly previousTotal: number;
}

/** 1 つの指標の、選んだ期間と直前の期間の動き */
export interface MetricSeries extends PeriodTotals {
  /** 1 日あたりの平均（`daily` の日の平均）。数える日が無ければ undefined */
  readonly averagePerDay: number | undefined;
  readonly daily: readonly DailyCount[];
  /** `daily` と同じ並び（N 日目どうしを重ねて描く）。比べられなければ空 */
  readonly previousDaily: readonly DailyCount[];
}

/** 日ごとの値の平均。1 日も無ければ undefined */
export function averageOf(daily: readonly DailyCount[]): number | undefined {
  return daily.length === 0 ? undefined : sumOf(daily) / daily.length;
}

function sumOf(daily: readonly DailyCount[]): number {
  return daily.reduce((sum, { count }) => sum + count, 0);
}

/**
 * 両方の期間にまたがる日ごとの件数を、2 つの期間に切り分ける
 * 期間系列
 *
 * 期間内の数が日ごとの数の合計になる指標（登録・購入）に使う。同じ人が複数の日に
 * 入る指標（アクティブユーザー）は合計にならないので使わない。
 *
 * @param countsByDate - 日（YYYY-MM-DD、JST）ごとの件数。無い日は 0 件
 */
export function seriesFromCounts(
  countsByDate: ReadonlyMap<string, number>,
  period: DayRange,
  previous: DayRange,
): MetricSeries {
  const counts = new Map(countsByDate);
  const daily = fillDateRange(period.startDate, period.endDate, counts);
  const previousDaily = fillDateRange(
    previous.startDate,
    previous.endDate,
    counts,
  );
  return {
    total: sumOf(daily),
    previousTotal: sumOf(previousDaily),
    averagePerDay: averageOf(daily),
    daily,
    previousDaily,
  };
}

/** 日付キーごとの出現数 */
export function countByDate(
  dates: readonly string[],
): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  for (const date of dates) counts.set(date, (counts.get(date) ?? 0) + 1);
  return counts;
}

/** 日付キーが期間に入るか（YYYY-MM-DD は文字列の大小が日付の前後と一致する） */
export function isWithin(date: string, range: DayRange): boolean {
  return date >= range.startDate && date <= range.endDate;
}

/** 内訳 1 行（区分と、その数） */
export interface BucketTotals<K extends string> extends PeriodTotals {
  readonly bucket: K;
}

/**
 * 内訳を区分ごとに両方の期間で数える
 * 内訳集計
 *
 * @param items - 1 件ごとの区分と日付。どちらの期間にも入らない日は無視する
 * @param buckets - 返す区分（0 件でもこの順で返す）
 */
export function bucketTotals<K extends string>(
  items: readonly { readonly bucket: K; readonly date: string }[],
  buckets: readonly K[],
  period: DayRange,
  previous: DayRange,
): readonly BucketTotals<K>[] {
  return buckets.map((bucket) => {
    const dates = items
      .filter((item) => item.bucket === bucket)
      .map((item) => item.date);
    return {
      bucket,
      total: dates.filter((date) => isWithin(date, period)).length,
      previousTotal: dates.filter((date) => isWithin(date, previous)).length,
    };
  });
}

/**
 * 直前の期間からの増減率（%）。直前が 0 なら undefined
 * 増減率
 *
 * 0 からの増加に率は無い。「+100%」等と出すと、静かな月の後の 1 件が大きな伸びに見える。
 */
export function percentChange(
  current: number,
  previous: number,
): number | undefined {
  return previous === 0 ? undefined : ((current - previous) / previous) * 100;
}

const PERCENT_FORMAT = new Intl.NumberFormat("ja-JP", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/**
 * 増減率を `+12.3%` / `−4.5%` / `0.0%` の形にする
 * 増減率表示
 *
 * 向きが色だけに頼らないよう、符号を必ず書く。丸めて 0 になるものには付けない。
 */
export function formatPercentChange(change: number): string {
  const rounded = Math.round(change * 10) / 10;
  const sign = rounded === 0 ? "" : rounded > 0 ? "+" : "−";
  return `${sign}${PERCENT_FORMAT.format(Math.abs(rounded))}%`;
}

/** 0〜1 の比を `23.1%` の形にする */
export function formatRatio(ratio: number): string {
  return `${PERCENT_FORMAT.format(ratio * 100)}%`;
}
