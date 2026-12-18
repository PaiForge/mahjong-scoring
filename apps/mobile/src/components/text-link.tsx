import { Pressable, StyleSheet, Text } from "react-native";

import { useLinkStyles } from "../lib/link-styles";
import { themed } from "../lib/use-theme";

/**
 * 文字の操作（web の `TEXT_LINK_CLASSES` に当たる）
 * テキストリンク
 *
 * 「終了する」「一覧へ戻る」のように、面を持たずに置く操作。ネイティブの
 * 文字ボタンの定石どおりアクセント色の太字で、下線は引かない（体裁の理由は
 * `useLinkStyles()`）。当たり判定は上下に広げて 44pt を確保する。
 */
export function TextLink({
  onPress,
  children,
  testID,
  subtle = false,
}: {
  readonly onPress: () => void;
  readonly children: string;
  /** Maestro のフローで引く印 */
  readonly testID?: string;
  /**
   * 控えめにする（小さい灰の文字）。本文の主な導線ではない付録の出口
   * （用語リンクを切る設定等）に使い、探している人にだけ見つかる強さにする
   */
  readonly subtle?: boolean;
}) {
  const styles = useStyles();
  const linkStyles = useLinkStyles();
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      accessibilityRole="link"
      hitSlop={8}
      style={styles.pressable}
    >
      {({ pressed }) => (
        <Text
          style={[
            styles.text,
            subtle ? styles.subtle : linkStyles.textButton,
            pressed &&
              (subtle ? styles.subtlePressed : linkStyles.textButtonPressed),
          ]}
        >
          {children}
        </Text>
      )}
    </Pressable>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    pressable: {
      paddingVertical: 6,
      paddingHorizontal: 8,
    },
    text: {
      fontSize: 15,
      textAlign: "center",
    },
    subtle: {
      fontSize: 13,
      color: colors.surface500,
    },
    subtlePressed: {
      color: colors.surface700,
    },
  }),
);
