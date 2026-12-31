import type { TableFormat } from "@mahjong-scoring/core";

/**
 * 本日の問題の見出しの辞書キー（`dailyProblem` 名前空間）
 * 本日の問題の見出しキー
 *
 * 三麻は別の URL の別の問題なので、見出しに形式を書き添える。ページ本体と読み込み中の
 * スケルトンが同じ見出しを出し、差し替わっても文字が変わらないようにする。
 */
export const DAILY_PROBLEM_TITLE_KEYS = {
  yonma: "title",
  sanma: "sanma.title",
} as const satisfies Record<TableFormat, string>;
