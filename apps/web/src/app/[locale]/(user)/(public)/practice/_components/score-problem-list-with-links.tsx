"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { ScoreQuestionResult } from "@mahjong-scoring/features/results/score-question-result";
import { formatScoreAnswer } from "@mahjong-scoring/features/results/format-score-answer";
import { ScoreTableModal } from "@/app/[locale]/(user)/(public)/reference/score-table/_components/score-table-modal";
import { ScoreProblemList } from "./score-problem-list";
import { TEXT_LINK_CLASSES } from "@/app/_components/_lib/link-classes";
import { useIsCompactViewport } from "@/app/_hooks/use-is-compact-viewport";
import {
  scoreTableFocusOf,
  type ScoreTableFocus,
} from "@mahjong-scoring/features/score-table/focus";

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
 * 引き方は和了形の点数計算の答え合わせ（`ResultDisplay`）の点数の行と同じく
 * 幅で変える。デスクトップ幅は正解の値を押すと点数表をモーダルで開く。
 * スマホ幅は正解の行を押すと行のすぐ下に点数表の抜粋（正解の行と前後 1 行）を
 * 開き、切り替え付きの全体は抜粋の「点数表全体を見る」からモーダルで開く。
 */
export function ScoreProblemListWithLinks({
  results,
  translationNamespace,
}: ScoreProblemListWithLinksProps) {
  const t = useTranslations(translationNamespace);
  const [scoreTableFocus, setScoreTableFocus] =
    useState<ScoreTableFocus | null>(null);
  const isCompact = useIsCompactViewport();

  return (
    <>
      <ScoreProblemList
        results={results}
        translationNamespace={translationNamespace}
        renderCorrectAnswer={(answer, result) =>
          // スマホ幅は行全体が押せるボタンになるので、値は文字のまま
          isCompact ? (
            formatScoreAnswer(answer, t)
          ) : (
            <button
              type="button"
              className={TEXT_LINK_CLASSES}
              onClick={() => setScoreTableFocus(scoreTableFocusOf(result))}
            >
              {formatScoreAnswer(answer, t)}
            </button>
          )
        }
        formatAnswer={formatScoreAnswer}
        onOpenFullScoreTable={isCompact ? setScoreTableFocus : undefined}
      />
      {scoreTableFocus !== null && (
        <ScoreTableModal
          isOpen
          onClose={() => setScoreTableFocus(null)}
          tab={scoreTableFocus}
          highlight={scoreTableFocus}
        />
      )}
    </>
  );
}
