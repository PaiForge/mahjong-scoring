import type { DeltaTone } from "@mahjong-scoring/features/challenge/signed-delta";

import { type Palette, PALETTES } from "./theme";

/**
 * 増減トーンごとの文字色（web の `DELTA_TONE_CLASSES`）
 * 増減トーン配色
 *
 * マイレコードの統計カードと結果画面の記録の節が共有する。
 */
export function deltaToneColors(
  colors: Palette,
): Readonly<Record<DeltaTone, string>> {
  return {
    up: colors.success,
    down: colors.destructive,
    flat: colors.surface500,
  };
}

/**
 * 増減トーン配色（ライト）
 *
 * @deprecated 外観に追従しない。{@link deltaToneColors} を使う。移行が済んだら消す
 */
export const DELTA_TONE_COLORS: Readonly<Record<DeltaTone, string>> =
  deltaToneColors(PALETTES.light);
