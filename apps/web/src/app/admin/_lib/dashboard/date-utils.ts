import {
  jstCalendarDate,
  jstDayKey,
  jstStartOfDay,
} from "@mahjong-scoring/features/jst";

/** 日付（YYYY-MM-DD、JST）で表した期間。両端を含む */
export interface DayRange {
  readonly startDate: string;
  readonly endDate: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * `now` から `days` 日前の日付（当日を含む範囲の開始日）を YYYY-MM-DD（JST）で返す。
 * 例: `daysAgo(28, now)` は当日を含む直近 28 日間の開始日。
 *
 * 現在時刻を内部で読まない純粋関数。読んでしまうと日付境界の振る舞いを
 * テストで固定できず、同じ画面の中で「今日」が複数回別々に解決される。
 *
 * @param days - 当日を含む日数
 * @param now - 「今」として扱う時刻（この Date は変更しない）
 */
export function daysAgo(days: number, now: Date): string {
  const { year, month, day } = jstCalendarDate(now);
  return jstDayKey(jstStartOfDay(year, month, day - days + 1));
}

/**
 * `now` の日付を YYYY-MM-DD（JST）で返す。
 *
 * @param now - 「今」として扱う時刻
 */
export function today(now: Date): string {
  return jstDayKey(now);
}

/**
 * `now` の前日（終わっている最後の日）を YYYY-MM-DD（JST）で返す。
 *
 * @param now - 「今」として扱う時刻
 */
export function yesterday(now: Date): string {
  return daysAgo(2, now);
}

/**
 * 期間の直前にある、同じ長さの期間を返す
 * 前期間
 *
 * ダッシュボードが増減を比べる相手。28 日の期間なら直前の 28 日になるので、
 * 両方が同じ曜日を同じ数だけ含む。
 *
 * @param range - 正しい期間（`resolveJstDateRange` を通した値）
 */
export function previousPeriod(range: DayRange): DayRange {
  // 日付キーどうしの差なので、両端とも UTC の 0 時として扱えば日数が狂わない
  const start = Date.parse(`${range.startDate}T00:00:00Z`);
  const end = Date.parse(`${range.endDate}T00:00:00Z`);
  const days = Math.round((end - start) / DAY_MS) + 1;
  const keyOf = (time: number) => new Date(time).toISOString().slice(0, 10);
  return {
    startDate: keyOf(start - days * DAY_MS),
    endDate: keyOf(start - DAY_MS),
  };
}
