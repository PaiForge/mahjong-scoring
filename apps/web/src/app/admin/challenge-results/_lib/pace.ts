/** ペースの計算に使う記録の列 */
export interface PaceTotals {
  readonly timeTaken: number;
  readonly score: number;
  readonly incorrectAnswers: number;
}

/**
 * 記録の 1 問あたりの秒数
 * 解答ペース
 *
 * `timeTaken / (score + incorrectAnswers)`。どの解答も正答かミスのどちらかなので、
 * 分母が答えた数になる。解答の無い記録はペースを持たず undefined。
 *
 * 不正を疑う手がかりとして列に出すだけで、しきい値で判定はしない — 判断は
 * 管理者がする。`timeTaken` は整数の秒で粗く、もっともらしい時間で記録を
 * 作られればこれでは見抜けない。
 *
 * 一覧の `pace` の並びと上限の絞り込みは同じ比を SQL で計算する（`queries.ts`）。
 * 片方を変えたらもう片方も揃える。
 */
export function secondsPerAnswer(totals: PaceTotals): number | undefined {
  const answered = totals.score + totals.incorrectAnswers;
  if (answered <= 0) return undefined;
  return totals.timeTaken / answered;
}

/**
 * URL の `?pace=` を 1 問あたりの秒数の上限として読む
 * ペース上限の解釈
 *
 * 数でない・0 以下・空は上限なし（undefined）。
 */
export function parseMaxPace(raw: string): number | undefined {
  if (raw.trim() === "") return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) return undefined;
  return value;
}
