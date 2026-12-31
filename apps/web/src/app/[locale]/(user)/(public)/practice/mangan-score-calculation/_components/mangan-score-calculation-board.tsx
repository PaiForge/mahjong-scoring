"use client";

import { Suspense, useMemo } from "react";
import { useTranslations } from "next-intl";
import type { ScoreQuestion } from "@mahjong-scoring/core";
import { useYakumanRules } from "@/app/_hooks/use-rule-settings-store";
import { QuestionGeneratingPlaceholder } from "../../_components/question-generating-placeholder";
import { ScoreCalculationQuestionBoard } from "../../_components/score-calculation-question-board";
import { YakuListDisplay } from "./yaku-list-display";
import { useSanmaRuleQuery } from "../../_hooks/use-sanma-rule-query";
import { PRACTICE_SLUG } from "@mahjong-scoring/features/practice-menu-types";
import type { ManganScoreCalculationQuestionResult } from "@mahjong-scoring/features/practice/mangan-score-calculation/types";
import type { RecordingPracticeBoardProps } from "@mahjong-scoring/features/practice/board-props";
import { manganScoreCalculationGenerateOptions } from "@mahjong-scoring/features/practice/score-calculation/generate-options";

type ManganScoreCalculationBoardProps =
  RecordingPracticeBoardProps<ManganScoreCalculationQuestionResult>;

/**
 * 満貫以上点数計算の出題盤面（手牌・役一覧の提示と点数の回答）
 *
 * 出題状態と回答ロジックを内包し、チャレンジ・トレーニング両モードで共有する。
 * 盤面の構図は点数計算と共通の {@link ScoreCalculationQuestionBoard}。
 * 満貫以上だけを出題し（{@link manganScoreCalculationGenerateOptions}）、
 * 手牌の直下に役一覧を添える。対局の形式（`?table=`）を読む境界は点数即答の
 * 盤面（`ScoreCalculationBoard`）と同じ。
 */
export function ManganScoreCalculationBoard(
  props: ManganScoreCalculationBoardProps,
) {
  const t = useTranslations("manganScoreCalculationChallenge");
  return (
    <Suspense
      fallback={
        <QuestionGeneratingPlaceholder
          label={t("generating")}
          boardHeight="manganScoreCalculation"
        />
      }
    >
      <ManganScoreCalculationBoardFromQuery {...props} />
    </Suspense>
  );
}

/** URL の対局の形式で出題する盤面 */
function ManganScoreCalculationBoardFromQuery(
  props: ManganScoreCalculationBoardProps,
) {
  const { isTraining = false } = props;
  const yakumanRules = useYakumanRules();
  const sanmaRule = useSanmaRuleQuery(PRACTICE_SLUG.manganScoreCalculation);
  const generateOptions = useMemo(
    () =>
      manganScoreCalculationGenerateOptions(
        yakumanRules,
        isTraining,
        sanmaRule,
      ),
    [yakumanRules, isTraining, sanmaRule],
  );

  return (
    <ScoreCalculationQuestionBoard
      {...props}
      generateOptions={generateOptions}
      translationNamespace="manganScoreCalculationChallenge"
      boardHeight="manganScoreCalculation"
      scoreRange="manganPlus"
      renderQuestionSupplement={renderYakuList}
      yakuGiven
    />
  );
}

/** 手牌の直下に添える役一覧（役が無い出題では何も出さない） */
function renderYakuList(question: ScoreQuestion) {
  return question.yakuDetails && question.yakuDetails.length > 0 ? (
    <YakuListDisplay yakuDetails={question.yakuDetails} />
  ) : undefined;
}
