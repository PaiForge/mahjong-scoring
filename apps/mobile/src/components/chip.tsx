import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { type Palette, byScheme, radius } from "../lib/theme";
import { useTheme } from "../lib/use-theme";

/** チップの配色 */
export type ChipTone = "primary" | "success" | "amber" | "neutral";

/** チップの文字色。地と対で決まる */
function foregroundOf(tone: ChipTone, colors: Palette): string {
  switch (tone) {
    case "primary":
      return colors.brandSubtleForeground;
    case "success":
      return colors.successStrong;
    case "amber":
      return colors.warningStrong;
    case "neutral":
      return colors.surface600;
  }
}

/**
 * チップの地。`amber` の地（Tailwind 既定の amber-100）はパレットで反転しないので、
 * ダークでは同じ色相の暗い側（amber-950）に替える（web の `dark:bg-amber-950`）。
 * 文字（`warningStrong`）はパレットがダークで明るい側に替える
 */
const tonesFor = byScheme(
  (
    colors,
    scheme,
  ): Readonly<
    Record<ChipTone, { readonly bg: string; readonly fg: string }>
  > => ({
    primary: { bg: colors.brandSubtle, fg: foregroundOf("primary", colors) },
    success: { bg: colors.successSubtle, fg: foregroundOf("success", colors) },
    amber: {
      bg: scheme === "dark" ? colors.amber950 : colors.amber100,
      fg: foregroundOf("amber", colors),
    },
    neutral: { bg: colors.surface100, fg: foregroundOf("neutral", colors) },
  }),
);

/**
 * 小さなラベルのチップ（web の `rounded-md` の淡い塗りのバッジ）
 * チップ
 *
 * 状態（取得済み・次の目標）・分類（門前 / 鳴き・コラム）を示す表示だけの印。
 * 枠も影も持たない — 枠と影は押せる面の記号なので、押せない印は塗りだけで
 * 地から浮かせる。「次」や注意を示すものは琥珀色（`amber`）。
 */
export function Chip({
  tone,
  icon,
  fixedTextSize = false,
  children,
}: {
  readonly tone: ChipTone;
  /** 文字の前に置く印（チェック等）。色は {@link chipForeground} で合わせる */
  readonly icon?: ReactNode;
  /**
   * 文字を OS の文字サイズの設定に追従させない。ヘッダーに置くときだけ渡す
   * （理由は `HeaderControl`）
   */
  readonly fixedTextSize?: boolean;
  readonly children: string;
}) {
  const { bg, fg } = tonesFor(useTheme().scheme)[tone];
  return (
    <View style={[styles.chip, { backgroundColor: bg }]}>
      {icon}
      <Text
        allowFontScaling={!fixedTextSize}
        style={[styles.label, { color: fg }]}
      >
        {children}
      </Text>
    </View>
  );
}

/**
 * チップの文字色（印をチップに添えるときに使う）
 *
 * @param colors 今の外観のパレット（`useColors()`）
 */
export function chipForeground(tone: ChipTone, colors: Palette): string {
  return foregroundOf(tone, colors);
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 4,
    minHeight: 24,
    borderRadius: radius.md,
    paddingHorizontal: 8,
    flexShrink: 0,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
  },
});
