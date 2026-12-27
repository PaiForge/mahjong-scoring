import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { radius } from "../lib/theme";
import { themed, useColors } from "../lib/use-theme";
import { ChevronDownIcon } from "./icons/icons";

/**
 * すぐ下の内容を開閉する 1 行の入口（文言を左、右端に矢印）
 * 開閉行の入口
 *
 * 答え合わせの面に並ぶ「内訳を確認」「点数表を確認」・手牌の注意書きが使う。
 * 並べたときに同じ形に見えるよう、タップ領域・押している間の地の色・矢印の向きを
 * ここで決める。文言は {@link DisclosureLabel} で渡し、開いた内容は置く側が描く。
 */
export function DisclosureTrigger({
  isOpen,
  onPress,
  testID,
  children,
}: {
  readonly isOpen: boolean;
  readonly onPress: () => void;
  readonly testID?: string;
  readonly children: ReactNode;
}) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ expanded: isOpen }}
      testID={testID}
      style={({ pressed }) => [styles.trigger, pressed && styles.pressed]}
    >
      {children}
      <View style={isOpen && styles.chevronOpen}>
        <ChevronDownIcon size={18} color={colors.surface400} />
      </View>
    </Pressable>
  );
}

/** {@link DisclosureTrigger} の文言 */
export function DisclosureLabel({ children }: { readonly children: string }) {
  const styles = useStyles();
  return <Text style={styles.label}>{children}</Text>;
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    trigger: {
      minHeight: 44,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
      borderRadius: radius.md,
    },
    pressed: {
      backgroundColor: colors.surface100,
    },
    label: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.surface700,
    },
    chevronOpen: {
      transform: [{ rotate: "180deg" }],
    },
  }),
);
