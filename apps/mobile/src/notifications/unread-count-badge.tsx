import { StyleSheet, Text, View } from "react-native";
import { countBadgeLabel } from "@mahjong-scoring/features/count-badge";

import { themed } from "../lib/use-theme";
import { hiddenFromAccessibility } from "../lib/accessibility-hidden";

/**
 * 未読の通知の件数のバッジ（web のヘッダーのベルの数字）
 * 未読数バッジ
 *
 * ホームのヘッダーのベルの右上に重ねる。色は web のベルと同じ赤の塗り。
 * 読み上げはベルの名前（「通知（未読 N 件）」）が持つので、ここは読ませない。
 */
export function UnreadCountBadge({ count }: { readonly count: number }) {
  const styles = useStyles();
  return (
    <View
      testID="notifications-unread-badge"
      {...hiddenFromAccessibility()}
      style={styles.badge}
    >
      <Text style={styles.label}>{countBadgeLabel(count)}</Text>
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    // 縁は地（ヘッダーのガラス・ベル）から切り離す面の色（card）。状態の印なので 2px
    badge: {
      minWidth: 18,
      height: 18,
      paddingHorizontal: 4,
      borderRadius: 9,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.destructive,
      borderWidth: 2,
      borderColor: colors.card,
    },
    label: {
      fontSize: 10,
      fontWeight: "700",
      color: colors.destructiveForeground,
      fontVariant: ["tabular-nums"],
    },
  }),
);
