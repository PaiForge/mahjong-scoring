import { useTranslations } from "use-intl";
import { buildAnswerComparisonTable } from "@mahjong-scoring/features/practice/answer-comparison-table";

import { DetailTable, type DetailTableRowExpansion } from "./detail-table";
import type { AnswerComparisonProps } from "@mahjong-scoring/features/results/answer-comparison-props";

/**
 * 正解とあなたの回答の対比（web の `AnswerComparison`）
 * 答え合わせ
 *
 * `correctExpansion` を渡すと正解の行が押せる行になり、押すと行のすぐ下に
 * 中身（点数系の結果では点数表の抜粋）を開閉する（右端の下向きの矢印）。
 */
export function AnswerComparison({
  translationNamespace,
  correct,
  user,
  outcome,
  difference,
  showTitle = true,
  correctExpansion,
}: AnswerComparisonProps & {
  /**
   * 正解の行を押したときに行の下に開閉するもの（点数系の結果で、正解の
   * セルの周りだけを切り出した点数表の抜粋）
   */
  readonly correctExpansion?: DetailTableRowExpansion;
}) {
  const tResult = useTranslations(`${translationNamespace}.result`);
  const tCommon = useTranslations("common");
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
        i === 0 && correctExpansion !== undefined
          ? { ...row, expansion: correctExpansion }
          : row,
      )}
    />
  );
}
