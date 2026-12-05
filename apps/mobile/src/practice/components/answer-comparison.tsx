import { useTranslations } from "use-intl";
import { buildAnswerComparisonTable } from "@mahjong-scoring/features/practice/answer-comparison-table";

import { DetailTable } from "./detail-table";
import type { AnswerComparisonProps } from "@mahjong-scoring/features/results/answer-comparison-props";

/**
 * 正解とあなたの回答の対比（web の `AnswerComparison`）
 * 答え合わせ
 *
 * `correctLink` を渡すと正解の行が押せる行になる（右端の矢印。web は正解の
 * 値そのものに点線の下線を敷く）。
 */
export function AnswerComparison({
  translationNamespace,
  correct,
  user,
  outcome,
  difference,
  showTitle = true,
  correctLink,
}: AnswerComparisonProps & {
  /** 正解の行を押したときの処理（点数系の結果で点数表を正解のセルで開く） */
  readonly correctLink?: {
    readonly onPress: () => void;
    readonly accessibilityHint: string;
  };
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
        i === 0 && correctLink !== undefined
          ? { ...row, link: correctLink }
          : row,
      )}
    />
  );
}
