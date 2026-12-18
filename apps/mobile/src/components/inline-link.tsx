import { Pressable, StyleSheet, Text, View } from "react-native";

import { useLinkStyles } from "../lib/link-styles";
import { useColors } from "../lib/use-theme";
import { ChevronRightIcon } from "./icons/icons";

/**
 * 押せない語と同じ大きさで並ぶ中に置く、押せる語（web の `TEXT_LINK_CLASSES`
 * を凡例・表のセルに当てている所）
 * 並びの中のリンク
 *
 * 結果画面の凡例の「不正解: N」は、隣の「正解: N」と同じ大きさで同じ行に
 * 並ぶ。ここではアクセント色だけでは押せる語を見分けられず、web は下線で
 * 示す。ネイティブの `Text` の下線は太さも位置も選べず（書体の細い線が
 * ベースラインに密着する）web の下線とは別物に見えるので、下線ではなく、
 * iOS・Android の定石どおり語の末尾の矢印（「不正解: 2 ›」）で示す。矢印は
 * 添える文字の大きさに合わせ、文字と同じアクセント色で描く。
 *
 * 表の行の中の語（内訳の役名）は語ではなく行を押せる面にする（`DetailTable`）。
 * 自分の行を持つ文字の操作は {@link TextLink}、文の途中の語は
 * `useLinkStyles().inline`（折り返すので記号を添えられない）。
 */
export function InlineLink({
  onPress,
  children,
  fontSize = 14,
  accessibilityLabel,
  accessibilityHint,
  testID,
}: {
  readonly onPress: () => void;
  readonly children: string;
  /** 添える文字の大きさ。記号もこれに合わせる */
  readonly fontSize?: number;
  readonly accessibilityLabel?: string;
  /** 押すと何が起きるか（「間違えた問題を見る」「役一覧で見る」） */
  readonly accessibilityHint?: string;
  /** Maestro のフローで引く印 */
  readonly testID?: string;
}) {
  const linkStyles = useLinkStyles();
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      testID={testID}
      hitSlop={8}
    >
      {({ pressed }) => (
        <View style={[styles.row, pressed && styles.pressed]}>
          <Text style={[{ fontSize }, linkStyles.textButton]}>{children}</Text>
          <ChevronRightIcon size={fontSize} color={colors.action} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  pressed: {
    opacity: 0.7,
  },
});
