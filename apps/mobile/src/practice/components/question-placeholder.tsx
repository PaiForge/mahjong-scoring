import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { themed, useColors } from "../../lib/use-theme";

/** 問題の生成中（web の `QuestionGeneratingPlaceholder`） */
export function QuestionPlaceholder({ label }: { readonly label: string }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.box}>
      <ActivityIndicator color={colors.action} />
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    box: {
      minHeight: 240,
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    label: {
      fontSize: 14,
      color: colors.surface400,
    },
  }),
);
