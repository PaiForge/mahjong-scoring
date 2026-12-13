"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { buildAnswerComparisonTable } from "@mahjong-scoring/features/practice/answer-comparison-table";
import { DetailTable, type DetailTableRowExpansion } from "./detail-table";
import type { AnswerComparisonProps } from "@mahjong-scoring/features/results/answer-comparison-props";

/**
 * 「正解 / あなたの回答」の対比表示
 * 回答対比
 *
 * 各練習の問題別フィードバック（{@link ProblemListAccordion} の renderDetail）で
 * 共通に使う体裁。何を正解として見せるかは練習ごとに違うので、値の組み立ては
 * 呼び出し側に任せ、ここは並べ方と正誤の色分けだけを持つ。
 *
 * 表そのものは {@link DetailTable} に委ねる。同じ詳細の中に並ぶ符・翻の内訳と
 * 同じ形（名前と値の表）にして、詳細の中で見た目を割らない。
 *
 * 数値で答える練習は `difference` を渡して「過不足」の行で締める。内訳の
 * 合計行と同じ位置に同じ体裁の行が来るので、2つの表の丈が揃うだけでなく、
 * 「何翻ずれていたのか」がその場で読める。役の選択のように差が数値に
 * ならない練習は渡さない（過不足はチップの色が示している）。雀頭符・待ち符の
 * ように符が数段階しかない練習も渡さない（正解と回答の符が並んだ時点で差は
 * 読み取れており、行を足しても情報が増えない）。
 *
 * `correctExpansion` / `correctBreakdown` を渡すと正解の行が押せる行になり、
 * 押すと行のすぐ下に中身（点数系の結果では点数表の抜粋、翻数・符を答える
 * 練習の結果ではその内訳）を開閉する。和了形の点数計算の答え合わせで、翻数・
 * 符・点数の行を押すとその行の下に内訳・抜粋が開くのと同じ約束。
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
   * 正解の行を押したときに行の下に開閉するもの（点数系の結果で、
   * 正解のセルの周りだけを切り出した点数表の抜粋）。開閉の状態は置く側が持つ
   */
  readonly correctExpansion?: DetailTableRowExpansion;
  /**
   * 正解の行を押したときに行の下に開く、正解の内訳の表（翻数即答・合計符の
   * 結果で、翻数・符の内訳）。淡い灰の面に載せ、開閉の状態はこの部品が持つ
   * （既定で閉じる）。`correctExpansion` と併用しない
   */
  readonly correctBreakdown?: ReactNode;
}) {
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
          hint: tBreakdown("toggle"),
          content: (
            // 内訳の表は合計の線を持つので、答え合わせの表の罫線と紛れない
            // よう地の色を変えた面に載せる（`BreakdownPanel` の sunken と同じ）
            <div className="rounded-panel bg-surface-50 p-3">
              {correctBreakdown}
            </div>
          ),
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
