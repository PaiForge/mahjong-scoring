import { Pressable, StyleSheet, Text, View } from "react-native";
import type { RankSlug } from "@mahjong-scoring/features/ranks/registry";

import { rankBeltColors } from "../lib/belt-colors";
import { themed, useTheme } from "../lib/use-theme";
import { BeltIcon } from "./icons/icons";

/**
 * 段級位のピル（web の `BeltPill` = 帯色の塗りに白抜きの帯アイコンと級名）
 *
 * `onPress` を渡すと押せるピルになる（web で `href` を渡したときと同じく、
 * その級の詳細へ送る）。押したときは少し薄くして押せたことを返す。
 *
 * 帯色の塗りと白抜きは外観で変えない（帯色は制度の色で、白は濃い塗りの上の
 * 文字）。ダークで暗い地に埋もれる級（初段の黒・無級の灰）だけ、帯色の一式が
 * 持つ明るい縁（`outline`）を外側に 1px 添える（web の `ring-1` と同じく
 * ピルの外に描き、大きさを変えない）。
 */
export function BeltPill({
  slug,
  label,
  onPress,
  accessibilityLabel,
}: {
  readonly slug: RankSlug;
  readonly label: string;
  readonly onPress?: () => void;
  /** 押せるピルの読み上げ名（「4級の合格基準を見る」）。級名だけでは行き先が分からない */
  readonly accessibilityLabel?: string;
}) {
  const styles = useStyles();
  const { scheme, colors } = useTheme();
  const belt = rankBeltColors(scheme)[slug];
  const pillStyle = [styles.pill, { backgroundColor: belt.fill }];
  const content = (
    <>
      {belt.outline !== undefined && (
        <View
          pointerEvents="none"
          style={[styles.outline, { borderColor: belt.outline }]}
        />
      )}
      <BeltIcon size={14} color={colors.white} />
      <Text style={styles.label}>{label}</Text>
    </>
  );
  if (onPress === undefined) return <View style={pillStyle}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel ?? label}
      hitSlop={8}
      style={({ pressed }) => [pillStyle, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    pill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      borderRadius: 9999,
      paddingHorizontal: 10,
      paddingVertical: 2,
    },
    outline: {
      position: "absolute",
      top: -1,
      right: -1,
      bottom: -1,
      left: -1,
      borderWidth: 1,
      borderRadius: 9999,
    },
    pressed: {
      opacity: 0.7,
    },
    label: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.white,
    },
  }),
);
