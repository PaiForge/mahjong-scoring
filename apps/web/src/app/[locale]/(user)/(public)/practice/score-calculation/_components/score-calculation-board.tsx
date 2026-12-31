"use client";

import { Suspense, useMemo } from "react";
import { useTranslations } from "next-intl";
import {
  useRuleSettingsStore,
  useYakumanRules,
} from "@/app/_hooks/use-rule-settings-store";
import { QuestionGeneratingPlaceholder } from "../../_components/question-generating-placeholder";
import { ScoreCalculationQuestionBoard } from "../../_components/score-calculation-question-board";
import { useSanmaRuleQuery } from "../../_hooks/use-sanma-rule-query";
import { PRACTICE_SLUG } from "@mahjong-scoring/features/practice-menu-types";
import type { ScoreCalculationQuestionResult } from "@mahjong-scoring/features/practice/score-calculation/types";
import type { RecordingPracticeBoardProps } from "@mahjong-scoring/features/practice/board-props";
import { scoreCalculationGenerateOptions } from "@mahjong-scoring/features/practice/score-calculation/generate-options";

type ScoreCalculationBoardProps =
  RecordingPracticeBoardProps<ScoreCalculationQuestionResult>;

/**
 * 点数計算の出題盤面（手牌の提示と点数の回答）
 *
 * 出題状態と回答ロジックを内包し、チャレンジ・トレーニング両モードで共有する。
 * 盤面の構図は満貫以上点数計算と共通の {@link ScoreCalculationQuestionBoard}。
 * 出題条件は {@link scoreCalculationGenerateOptions}。
 *
 * 対局の形式（`?table=`）を `useSearchParams()` で読むため、静的ルートでは
 * この境界の内側だけがクライアント描画になる。待つ間は、盤面が問題を作る前に
 * 出すものと同じ文言・同じ高さを出す。
 */
export function ScoreCalculationBoard(props: ScoreCalculationBoardProps) {
  const t = useTranslations("scoreCalculationChallenge");
  return (
    <Suspense
      fallback={
        <QuestionGeneratingPlaceholder
          label={t("generating")}
          boardHeight="scoreCalculation"
        />
      }
    >
      <ScoreCalculationBoardFromQuery {...props} />
    </Suspense>
  );
}

/** URL の対局の形式で出題する盤面 */
function ScoreCalculationBoardFromQuery(props: ScoreCalculationBoardProps) {
  const { isTraining = false } = props;
  const renfonpaiAs4Fu = useRuleSettingsStore((s) => s.renfonpaiAs4Fu);
  const kiriageMangan = useRuleSettingsStore((s) => s.kiriageMangan);
  const yakumanRules = useYakumanRules();
  const sanmaRule = useSanmaRuleQuery(PRACTICE_SLUG.scoreCalculation);
  const generateOptions = useMemo(
    () =>
      scoreCalculationGenerateOptions(
        { renfonpaiAs4Fu, kiriageMangan, yakumanRules },
        isTraining,
        sanmaRule,
      ),
    [renfonpaiAs4Fu, kiriageMangan, yakumanRules, isTraining, sanmaRule],
  );

  return (
    <ScoreCalculationQuestionBoard
      {...props}
      generateOptions={generateOptions}
      translationNamespace="scoreCalculationChallenge"
      boardHeight="scoreCalculation"
    />
  );
}
