import { StyleSheet, View } from "react-native";

import { CheckIcon } from "../../components/icons/icons";
import { themed, useColors } from "../../lib/use-theme";

/**
 * 済みの印（web の `DoneMark` = 緑の丸に白抜きのチェック）
 * 完了マーク
 *
 * @param label 読み上げる名前（「完了済み」）
 */
export function DoneMark({ label }: { readonly label: string }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={styles.circle}
    >
      <CheckIcon size={14} color={colors.successForeground} />
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    circle: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: colors.success,
      alignItems: "center",
      justifyContent: "center",
    },
  }),
);
