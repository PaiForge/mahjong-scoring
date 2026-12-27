import { StyleSheet, View } from "react-native";

import { themed } from "../lib/use-theme";

/**
 * 未読の印（web の緑の点）
 * 未読の点
 *
 * 通知・お知らせの行の行末と、通知の画面のタブの文言の右に置く。読み上げは置き場所の
 * 名前（「未読、…」）が持つので、ここは名前を持たない。
 *
 * @param color - 点の色。省略は緑。塗りの上（選んだタブ）では文字と同じ色を渡す
 */
export function UnreadDot({ color }: { readonly color?: string }) {
  const styles = useStyles();
  return (
    <View
      style={[styles.dot, color !== undefined && { backgroundColor: color }]}
    />
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    dot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.action,
    },
  }),
);
