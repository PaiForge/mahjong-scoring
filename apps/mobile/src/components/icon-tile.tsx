import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { colors, radius } from "../lib/theme";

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
 * 地の色は絵の色と組で決まるので、中の絵には {@link iconTileForeground} の色を渡す。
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
  return (
    <View
      style={[
        styles.tile,
        { width: size, height: size },
        { backgroundColor: TILE_BACKGROUND[tone] },
      ]}
    >
      {children}
    </View>
  );
}

/** アイコンの地の種類（{@link IconTile}） */
export type IconTileTone = "neutral" | "brand";

const TILE_BACKGROUND: Readonly<Record<IconTileTone, string>> = {
  neutral: colors.surface100,
  brand: colors.brandSubtle,
};

/**
 * 地に載せる絵の色
 * アイコンタイル前景色
 */
export const iconTileForeground: Readonly<Record<IconTileTone, string>> = {
  neutral: colors.surface600,
  brand: colors.brandSubtleForeground,
};

const styles = StyleSheet.create({
  tile: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
  },
});
