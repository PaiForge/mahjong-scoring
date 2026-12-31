import { StyleSheet, Text, View } from "react-native";
import type { SanmaResultNotes } from "@mahjong-scoring/features/results/sanma-result-notes";

import { radius } from "../../lib/theme";
import { themed } from "../../lib/use-theme";

/**
 * 三麻の補足の囲み（web の `SanmaResultNotesPanel`）
 * 三麻補足の囲み
 *
 * ツモの合計と四麻との差・抜いた北がドラになることを、答え合わせの面の隣に
 * 添える。回答欄は四麻と同じ「子から / 親から」のままなので、受け取る合計が
 * 四麻より少ないことはここで必ず見せる（補助の面。正誤の色は使わない）。
 *
 * @param notes - 添える文（`results/sanma-result-notes.ts` が組む）。四麻の問題・
 *   添える文が無い問題は undefined で、何も描かない
 */
export function SanmaResultNotesPanel({
  notes,
}: {
  readonly notes: SanmaResultNotes | undefined;
}) {
  const styles = useStyles();
  if (notes === undefined) return undefined;
  return (
    <View style={styles.panel} testID="result-sanma-notes">
      {notes.tsumoTotal !== undefined && (
        <Text style={styles.total}>{notes.tsumoTotal}</Text>
      )}
      {notes.tsumoLoss !== undefined && (
        <Text style={styles.note}>{notes.tsumoLoss}</Text>
      )}
      {notes.nukiPeiIsDora !== undefined && (
        <Text style={styles.note}>{notes.nukiPeiIsDora}</Text>
      )}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    panel: {
      gap: 4,
      borderWidth: 1,
      borderColor: colors.panel,
      borderRadius: radius.panel,
      backgroundColor: colors.brandSubtle,
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    total: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.foreground,
    },
    note: {
      fontSize: 12,
      lineHeight: 18,
      color: colors.surface700,
    },
  }),
);
