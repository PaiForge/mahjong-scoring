import { StyleSheet, Text, View } from "react-native";
import { countBadgeLabel } from "@mahjong-scoring/features/count-badge";

import { themed } from "../lib/use-theme";
import { hiddenFromAccessibility } from "../lib/accessibility-hidden";

/**
 * 未読の通知の件数のバッジ（web のヘッダーのベルの数字）
 * 未読数バッジ
 *
 * アプリはヘッダーにベルを置かず、マイページの「通知」の行末と、ホームの
 * ヘッダーのアバターの右上（`size="sm"`。アバターに重ねるので一回り小さく）に
 * これを出す。色は web のベルと同じ赤の塗り。読み上げは置き場所の名前
 * （「通知（未読 N 件）」等）が持つので、ここは読ませない。
 */
export function UnreadCountBadge({
  count,
  size = "md",
}: {
  readonly count: number;
  readonly size?: "sm" | "md";
}) {
  const styles = useStyles();
  return (
    <View
      testID="notifications-unread-badge"
      {...hiddenFromAccessibility()}
      style={[styles.badge, size === "sm" && styles.badgeSm]}
    >
      <Text style={[styles.label, size === "sm" && styles.labelSm]}>
        {countBadgeLabel(count)}
      </Text>
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    badge: {
      minWidth: 20,
      height: 20,
      paddingHorizontal: 6,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.destructive,
    },
    // 地（ヘッダーのガラス・アバター）から切り離す面の色（card）の縁。状態の印なので 2px
    badgeSm: {
      minWidth: 18,
      height: 18,
      paddingHorizontal: 4,
      borderRadius: 9,
      borderWidth: 2,
      borderColor: colors.card,
    },
    label: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.destructiveForeground,
      fontVariant: ["tabular-nums"],
    },
    labelSm: {
      fontSize: 10,
    },
  }),
);
