import { StyleSheet, View } from "react-native";

import { CheckIcon } from "../components/icons/icons";
import { themed, useColors } from "../lib/use-theme";
import { hiddenFromAccessibility } from "../lib/accessibility-hidden";

const SIZES = {
  sm: { circle: 16, check: 10 },
  md: { circle: 24, check: 14 },
} as const;

/**
 * 済みの印 — 緑の丸に白抜きのチェック（web の `DoneMark`）
 * 済みマーク
 *
 * 道場の行程（レッスンの完了）・級の進み具合の段・レッスンの目次と完了の表示で、
 * 同じ「済んだ」を同じ形で示す。
 *
 * @param label 読み上げの名前（「完了」等）。省略すると装飾として読み上げから外す
 * @param size md は行の末尾に添える既定の大きさ。sm は 1 行の文字に並べる大きさ
 */
export function DoneMark({
  label,
  size = "md",
}: {
  readonly label?: string;
  readonly size?: keyof typeof SIZES;
}) {
  const { circle, check } = SIZES[size];
  const colors = useColors();
  const styles = useStyles();
  return (
    <View
      accessible={label !== undefined}
      accessibilityRole={label === undefined ? undefined : "image"}
      accessibilityLabel={label}
      {...hiddenFromAccessibility(label === undefined)}
      style={[
        styles.circle,
        { width: circle, height: circle, borderRadius: circle / 2 },
      ]}
    >
      <CheckIcon size={check} color={colors.successForeground} />
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    circle: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.success,
    },
  }),
);
