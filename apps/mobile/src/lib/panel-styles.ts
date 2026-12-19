import type { ViewStyle } from "react-native";

import { type Palette, borderWidth, radius } from "./theme";

/**
 * 内側の情報カードの枠（web の `rounded-panel border border-panel bg-card`）
 * パネル枠
 *
 * 表示だけのカード・表・設定のカード・開閉する枠・入力欄が共有する。線は
 * すべて 1px（web と同じフラット）で、押せる面との違いは枠ではなく塗り
 * （ボタンの緑・帯色）と押している間の地の色で示す。面は `card`（ダークで紺）。
 *
 * @param colors 今の外観のパレット（`useColors()`・`themed()` の引数）
 */
export function panelFrameStyle(colors: Palette): ViewStyle {
  return {
    borderWidth: borderWidth.panel,
    borderColor: colors.panel,
    borderRadius: radius.panel,
    backgroundColor: colors.card,
    overflow: "hidden",
  };
}
