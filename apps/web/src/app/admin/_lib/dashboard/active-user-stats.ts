import { type DailyCount, fillDateRange } from "./aggregate-by-day";

/** 期間内のアクティブユーザーの数字（ダッシュボードの KPI とグラフ） */
export interface ActiveUserStats {
  /** 期間内に 1 日でも使った人数（同じ人は 1 回だけ数える） */
  readonly total: number;
  /** 1 日あたりの人数の平均（`daily` の日の平均）。数える日が無ければ undefined */
  readonly averagePerDay: number | undefined;
  /** 日ごとの人数。記録のある日（記録の開始日から今日まで）だけ */
  readonly daily: readonly DailyCount[];
  /** 記録の開始日（表の最初の行の日。YYYY-MM-DD、JST）。まだ 1 行も無ければ undefined */
  readonly recordsSince: string | undefined;
}

/**
 * 日ごとの人数から、期間内のアクティブユーザーの数字を組み立てる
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
 * @design 平均は「記録のある日」の平均（日ごとの人数の合計 ÷ その日数）
 * 期間内の人数（`total`）と並べると、毎日来る人が多いのか、入れ替わっているのかが
 * 読める（平均が `total` に近いほど同じ人が毎日使っている）。
 *
 * @param countsByDay - 日（YYYY-MM-DD、JST）ごとの人数。期間の外の日は無視する
 * @param total - 期間内に 1 日でも使った人数
 * @param range - 期間（両端を含む）
 * @param recordsSince - 記録の開始日。まだ 1 行も無ければ undefined
 * @param todayKey - 今日（JST）
 */
export function buildActiveUserStats(
  countsByDay: ReadonlyMap<string, number>,
  total: number,
  range: { readonly startDate: string; readonly endDate: string },
  recordsSince: string | undefined,
  todayKey: string,
): ActiveUserStats {
  if (recordsSince === undefined)
    return { total: 0, averagePerDay: undefined, daily: [], recordsSince };

  // YYYY-MM-DD は文字列の大小が日付の前後と一致する
  const first = range.startDate > recordsSince ? range.startDate : recordsSince;
  const last = range.endDate < todayKey ? range.endDate : todayKey;
  const daily =
    first > last ? [] : fillDateRange(first, last, new Map(countsByDay));
  const sum = daily.reduce((acc, d) => acc + d.count, 0);
  return {
    total,
    averagePerDay: daily.length === 0 ? undefined : sum / daily.length,
    daily,
    recordsSince,
  };
}
