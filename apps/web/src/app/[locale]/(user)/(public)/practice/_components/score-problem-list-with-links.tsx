"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { ScoreQuestionResult } from "@mahjong-scoring/features/results/score-question-result";
import { formatScoreAnswer } from "@mahjong-scoring/features/results/format-score-answer";
import { ScoreTableModal } from "@/app/[locale]/(user)/(public)/reference/score-table/_components/score-table-modal";
import { ScoreProblemList } from "./score-problem-list";
import type { TableFormat } from "@mahjong-scoring/core";
import type { ScoreTableFocus } from "@mahjong-scoring/features/score-table/focus";

interface ScoreProblemListWithLinksProps {
  readonly results: readonly ScoreQuestionResult[];
  /**
   * i18n の翻訳ネームスペース（例: "scoreTableChallenge"）
   * 翻訳ネームスペース
   */
  readonly translationNamespace: string;
}

/**
 * 点数系練習共通の問題別フィードバック一覧（点数表モーダル付き）
 * 点数問題一覧（点数表付き）
 *
 * ScoreProblemList をラップし、正解からその条件をハイライトした点数表を
 * 引けるようにする。点数表練習・点数計算練習・昇級試験で共通して使用される。
 *
 * 正解の行を押すと行のすぐ下に点数表の抜粋（正解の行と前後 1 行）を開き、
 * 切り替え付きの全体は抜粋の「点数表全体を見る」からモーダルで開く（和了形の
 * 点数計算のスマホ幅の答え合わせの点数の行と同じ約束）。
 *
 * 和了形の点数計算のデスクトップ幅（3 列の表）は点数表をモーダルで開くが、
 * この一覧は幅に依らず同じ形にする。名前と値の 2 列の表で、デスクトップ幅でも
 * 行の下に抜粋を開く幅が足りる。
 */
export function ScoreProblemListWithLinks({
  results,
  translationNamespace,
}: ScoreProblemListWithLinksProps) {
  const t = useTranslations(translationNamespace);
  // 点数表モーダルで開く位置と対局の形式。閉じている間は undefined
  const [scoreTable, setScoreTable] = useState<
    | { readonly focus: ScoreTableFocus; readonly tableFormat: TableFormat }
    | undefined
  >(undefined);

  return (
    <>
      <ScoreProblemList
        results={results}
        translationNamespace={translationNamespace}
        // 押せるのは行全体（値は文字のまま）
        renderCorrectAnswer={(answer) => formatScoreAnswer(answer, t)}
        formatAnswer={formatScoreAnswer}
        onOpenFullScoreTable={(focus, tableFormat) =>
          setScoreTable({ focus, tableFormat })
        }
      />
      {scoreTable !== undefined && (
        <ScoreTableModal
          isOpen
          onClose={() => setScoreTable(undefined)}
          tab={scoreTable.focus}
          highlight={scoreTable.focus}
          tableFormat={scoreTable.tableFormat}
        />
      )}
    </>
  );
}
