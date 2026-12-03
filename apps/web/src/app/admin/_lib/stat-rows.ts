/** 累計と期間内の件数を持つ集計表の行 */
interface CountedStatRow {
  readonly total: number;
  readonly inPeriod: number;
}

/**
 * 集計表の行から求めた合計と、横棒の分母
 * 集計行の合計
 */
export interface StatRowTotals {
  /** 全行の累計の和 */
  readonly total: number;
  /** 全行の期間内の件数の和 */
  readonly inPeriod: number;
  /** 行の累計の最大（横棒の分母）。行が無ければ 0 */
  readonly maxTotal: number;
}

/**
 * 集計表（レッスン・チャレンジ・保存した問題）の行から合計と横棒の分母を求める
 * 集計行の合計計算
 *
 * 表ごとに数え方が食い違わないよう 1 か所で持つ。渡した行をすべて数えるので、
 * レジストリに無い値の行（末尾に出す行）を含めるかは呼び出し側が渡す行で決める。
 *
 * @param rows - 表に出す行
 */
export function summarizeStatRows(
  rows: readonly CountedStatRow[],
): StatRowTotals {
  return {
    total: rows.reduce((sum, row) => sum + row.total, 0),
    inPeriod: rows.reduce((sum, row) => sum + row.inPeriod, 0),
    maxTotal: rows.reduce((max, row) => Math.max(max, row.total), 0),
  };
}

/**
 * 文字列の昇順の比較（ロケールに依らない）
 * 文字列比較
 *
 * レジストリに無い値の行を、実行環境の言語に依らず同じ順で末尾に並べるために使う。
 */
export function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
