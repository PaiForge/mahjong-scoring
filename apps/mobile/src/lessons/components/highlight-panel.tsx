import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { Chip } from "../../components/chip";
import { borderWidth, radius } from "../../lib/theme";
import { themed } from "../../lib/use-theme";
import { lessonColumnColors } from "../lesson-colors";

/** Tailwind 既定の amber-800（ダークの囲みの枠。web の `dark:border-amber-800`） */
const AMBER_800 = "#92400e";

/**
 * 目を引かせる囲み（web の `HighlightPanel` = 琥珀色の細い枠と淡い面）
 * 強調パネル
 *
 * 教本のコラム・計算手順など「本筋の隣に置く箱」。
 *
 * ダークでは淡い琥珀の面と枠が紺の地で白く浮くので、同じ色相の暗い段に落とす
 * （面は `lessonColumnColors` の地、枠は amber-800。web の `HighlightPanel` と同じ）。
 * 文字の色は持たず地の文の色を継ぐ。
 */
export function HighlightPanel({ children }: { readonly children: ReactNode }) {
  const styles = useStyles();
  return <View style={styles.panel}>{children}</View>;
}

/**
 * 教本のコラム（web の `GuideColumn`）
 * 教本コラム
 *
 * 琥珀色の囲みに、分類ラベルのチップと見出しを載せた形。
 */
export function GuideColumn({
  label,
  title,
  children,
}: {
  readonly label: string;
  readonly title: string;
  readonly children: ReactNode;
}) {
  const styles = useStyles();
  return (
    <HighlightPanel>
      <View style={styles.labelRow}>
        <Chip tone="amber">{label}</Chip>
      </View>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <View style={styles.body}>{children}</View>
    </HighlightPanel>
  );
}

const useStyles = themed((colors, scheme) =>
  StyleSheet.create({
    panel: {
      borderWidth: borderWidth.panel,
      borderColor: scheme === "dark" ? AMBER_800 : colors.amber300,
      borderRadius: radius.panel,
      backgroundColor: lessonColumnColors(scheme).background,
      padding: 20,
    },
    labelRow: {
      flexDirection: "row",
      marginBottom: 8,
    },
    title: {
      marginBottom: 8,
      fontSize: 14,
      fontWeight: "600",
      color: colors.surface900,
    },
    body: {
      gap: 8,
    },
  }),
);
