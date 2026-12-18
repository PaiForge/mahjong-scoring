import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { type Palette, PALETTES, radius } from "../lib/theme";
import { useColors } from "../lib/use-theme";

/**
 * 行の頭に置くアイコンの地（iOS の設定アプリ・blindfold-chess の `ListIcon` と同じ置き方）
 * アイコンタイル
 *
 * アイコンを角丸の淡い地に載せ、並んだ行の頭の幅と高さをそろえる。地は 2 種類:
 *
 * - `neutral` — 淡い灰の地に灰の絵。マイページの各機能への行
 * - `brand` — 淡緑の補助面に濃い緑の絵。練習アイコン（どの練習の数字かを絵でも示す）と、
 *   並んだ行の中で主に開いてほしい 1 行（マイレコード。web の `MyPageMenu` と同じ）。
 *   緑の塗りは押して始めるボタンの記号なので、地は塗りにせず淡緑にとどめる
 *
 * 地の色は絵の色と組で決まるので、中の絵には {@link iconTileForegroundColor} の色を渡す。
 * 地も絵もパレットから引くので外観に追従する。
 */
export function IconTile({
  tone = "neutral",
  size = 32,
  children,
}: {
  readonly tone?: IconTileTone;
  /** 地の一辺（pt）。絵はその 6 割ほどにする */
  readonly size?: number;
  readonly children: ReactNode;
}) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.tile,
        { width: size, height: size },
        { backgroundColor: tileBackground(tone, colors) },
      ]}
    >
      {children}
    </View>
  );
}

/** アイコンの地の種類（{@link IconTile}） */
export type IconTileTone = "neutral" | "brand";

function tileBackground(tone: IconTileTone, colors: Palette): string {
  return tone === "brand" ? colors.brandSubtle : colors.surface100;
}

/**
 * 地に載せる絵の色
 * アイコンタイル前景色
 *
 * @param colors 今の外観のパレット（`useColors()`）
 */
export function iconTileForegroundColor(
  tone: IconTileTone,
  colors: Palette,
): string {
  return tone === "brand" ? colors.brandSubtleForeground : colors.surface600;
}

/**
 * 地に載せる絵の色（ライト）
 *
 * @deprecated 外観に追従しない。{@link iconTileForegroundColor} を使う。移行が済んだら消す
 */
export const iconTileForeground: Readonly<Record<IconTileTone, string>> = {
  neutral: iconTileForegroundColor("neutral", PALETTES.light),
  brand: iconTileForegroundColor("brand", PALETTES.light),
};

const styles = StyleSheet.create({
  tile: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
  },
});
