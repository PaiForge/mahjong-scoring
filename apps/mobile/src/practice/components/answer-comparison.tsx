import { useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useTranslations } from "use-intl";
import { buildAnswerComparisonTable } from "@mahjong-scoring/features/practice/answer-comparison-table";

import { radius } from "../../lib/theme";
import { themed } from "../../lib/use-theme";
import { DetailTable, type DetailTableRowExpansion } from "./detail-table";
import type { AnswerComparisonProps } from "@mahjong-scoring/features/results/answer-comparison-props";

/**
 * 正解とあなたの回答の対比（web の `AnswerComparison`）
 * 答え合わせ
 *
 * `correctExpansion` / `correctBreakdown` を渡すと正解の行が押せる行になり、
 * 押すと行のすぐ下に中身（点数系の結果では点数表の抜粋、翻数・符を答える
 * 練習の結果ではその内訳）を開閉する（右端の下向きの矢印）。和了形の点数
 * 計算の答え合わせで、翻数・符・点数の行の下に内訳・抜粋が開くのと同じ約束。
 */
export function AnswerComparison({
  translationNamespace,
  correct,
  user,
  outcome,
  difference,
  showTitle = true,
  correctExpansion,
  correctBreakdown,
}: AnswerComparisonProps & {
  /**
   * 正解の行を押したときに行の下に開閉するもの（点数系の結果で、正解の
   * セルの周りだけを切り出した点数表の抜粋）
   */
  readonly correctExpansion?: DetailTableRowExpansion;
  /**
   * 正解の行を押したときに行の下に開く、正解の内訳の表（翻数即答・合計符の
   * 結果で、翻数・符の内訳）。淡い灰の面に載せ、開閉の状態はこの部品が持つ
   * （既定で閉じる）。`correctExpansion` と併用しない
   */
  readonly correctBreakdown?: ReactNode;
}) {
  const styles = useStyles();
  const tResult = useTranslations(`${translationNamespace}.result`);
  const tCommon = useTranslations("common");
  const tBreakdown = useTranslations("challenge.scoreBreakdown");
  const [isBreakdownOpen, setIsBreakdownOpen] = useState(false);
  const expansion: DetailTableRowExpansion | undefined =
    correctExpansion ??
    (correctBreakdown === undefined
      ? undefined
      : {
          expanded: isBreakdownOpen,
          onToggle: () => setIsBreakdownOpen((open) => !open),
          accessibilityHint: tBreakdown("toggle"),
          testID: "answer-comparison-correct",
          // 内訳の表は合計の線を持つので、答え合わせの表の罫線と紛れない
          // よう地の色を変えた面に載せる（`BreakdownPanel` の sunken と同じ）
          content: <View style={styles.sunken}>{correctBreakdown}</View>,
        });
  const table = buildAnswerComparisonTable({
    tResult,
    tCommon,
    correct,
    user,
    outcome,
    difference,
    showTitle,
  });
  return (
    <DetailTable
      {...table}
      // 先頭の行が正解（`buildAnswerComparisonTable` の並び）
      rows={table.rows.map((row, i) =>
        i === 0 && expansion !== undefined ? { ...row, expansion } : row,
      )}
    />
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    sunken: {
      borderRadius: radius.panel,
      backgroundColor: colors.surface50,
      padding: 12,
    },
  }),
);
