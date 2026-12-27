import type { CurriculumSection } from "@mahjong-scoring/features/curriculum/registry";

import { type ColorScheme, type Palette, withAlpha } from "../lib/theme";

/** 琥珀（Tailwind 既定の amber-600）。コラムの印（注意・電球）の色。ダークでも同じ */
const AMBER_600 = "#d97706";

/**
 * コラム・注意の囲みの配色（外観ごと）
 * コラム配色
 *
 * web の教本は Tailwind 既定の色（琥珀のコラム）をクラスで直接使っており、
 * `globals.css` のトークンには載っていない。同じ値を hex で写す（`lib/theme.ts` は
 * トークンの写しに留める）。
 *
 * - `background` — 囲みの地。ライトは web の `bg-amber-50/60`、ダークは同じ色相の
 *   暗い側で、web の `dark:bg-amber-950/40` と同じ amber-950 を 40%。淡い琥珀のままだと
 *   ダークのカードの中で明るい面だけが浮く。60% は紺の地の上で茶が強く出るので web に揃えた
 * - `accent` — 印（注意の文字・電球）の琥珀。web は `text-amber-600` に `dark:` を
 *   持たないので、両方の外観で同じ値
 */
export function lessonColumnColors(scheme: ColorScheme): {
  readonly background: string;
  readonly accent: string;
} {
  return {
    background:
      scheme === "dark" ? withAlpha("#451a03", 0.4) : withAlpha("#fffbeb", 0.6),
    accent: AMBER_600,
  };
}

/**
 * セクション（カテゴリ）ごとの配色（web の `SECTION_CATEGORY_COLOR_CLASS`）
 * セクション配色
 *
 * 区別のための色なので外観で変えない。
 */
export const SECTION_COLORS: Readonly<Record<CurriculumSection, string>> = {
  introduction: "#94a3b8",
  mangan: "#f43f5e",
  fu: "#00904a",
  yaku: "#f59e0b",
  score: "#0ea5e9",
  memorization: "#8b5cf6",
};

/** 手牌パターンの解説の一覧の見出しの色（Tailwind の teal-500。web と同じ） */
export const TEHAI_PATTERN_GUIDES_COLOR = "#14b8a6";

/**
 * 正誤の濃い文字色（web の `text-success-strong` / `text-destructive-strong`）
 * 正誤文字色
 *
 * パレットの `successStrong` / `destructiveStrong` を引く（ダークでは明るい側）。
 *
 * @param colors 今の外観のパレット（`useColors()`）
 */
export function verdictTextColor(colors: Palette): {
  readonly correct: string;
  readonly incorrect: string;
} {
  return {
    correct: colors.successStrong,
    incorrect: colors.destructiveStrong,
  };
}
