"use client";

import { Suspense, useCallback } from "react";
import { useTranslations } from "next-intl";
import { generateMachiFuQuestion } from "@mahjong-scoring/core";
import { FuChoiceGrid } from "../../_components/fu-choice-grid";
import { useFuChoiceBoard } from "@mahjong-scoring/features/practice/use-fu-choice-board";
import { MACHI_FU_OPTIONS } from "@mahjong-scoring/features/practice/machi-fu/fu-options";
import { MachiFuPrompt } from "./machi-fu-prompt";
import { QuestionGeneratingPlaceholder } from "../../_components/question-generating-placeholder";
import { QuestionPrompt } from "../../_components/question-prompt";
import { useSanmaRuleQuery } from "../../_hooks/use-sanma-rule-query";
import { PRACTICE_SLUG } from "@mahjong-scoring/features/practice-menu-types";
import { toQuestionResult } from "@mahjong-scoring/features/practice/machi-fu/types";
import type { MachiFuQuestionResult } from "@mahjong-scoring/features/practice/machi-fu/types";
import type { RecordingPracticeBoardProps } from "@mahjong-scoring/features/practice/board-props";

type MachiFuBoardProps = RecordingPracticeBoardProps<MachiFuQuestionResult>;

/**
 * 待ち符の出題盤面（待ち牌・和了牌の提示と2択）
 *
 * 出題状態と回答ロジックを内包し、チャレンジ・トレーニング両モードで共有する。
 *
 * 対局の形式（`?table=`）を `useSearchParams()` で読むため、静的ルートでは
 * この境界の内側だけがクライアント描画になる。
 */
export function MachiFuBoard(props: MachiFuBoardProps) {
  return (
    <Suspense fallback={<GeneratingPlaceholder />}>
      <MachiFuBoardFromQuery {...props} />
    </Suspense>
  );
}

/** 盤面の場所を空けて待つ表示（URL を読む前と、最初の問題を作る前） */
function GeneratingPlaceholder() {
  const t = useTranslations("machiFu");
  return (
    <QuestionGeneratingPlaceholder
      label={t("generating")}
      boardHeight="machiFu"
    />
  );
}

/** URL の対局の形式で出題する盤面 */
function MachiFuBoardFromQuery({
  showFeedback,
  isCountingDown = false,
  onAnswer,
  onRecordResult,
  onPresentQuestion,
}: MachiFuBoardProps) {
  const t = useTranslations("machiFu");
  const sanmaRule = useSanmaRuleQuery(PRACTICE_SLUG.machiFu);
  const generateQuestion = useCallback(
    () => generateMachiFuQuestion(undefined, undefined, sanmaRule),
    [sanmaRule],
  );
  const { question, selectedFu, handleSelect } = useFuChoiceBoard({
    generateQuestion,
    options: MACHI_FU_OPTIONS,
    toResult: toQuestionResult,
    showFeedback,
    onAnswer,
    onRecordResult,
    onPresentQuestion,
  });

  if (!question) {
    return <GeneratingPlaceholder />;
  }

  return (
    <div className="mt-6 space-y-5">
      {/* Machi tiles */}
      <MachiFuPrompt tiles={question.tiles} agariHai={question.agariHai} />

      {/* Question */}
      <QuestionPrompt>{t("questionPrompt")}</QuestionPrompt>

      {/* Fu options */}
      <FuChoiceGrid
        options={MACHI_FU_OPTIONS}
        answer={question.answer}
        selectedFu={selectedFu}
        showFeedback={showFeedback}
        isCountingDown={isCountingDown}
        onSelect={handleSelect}
        columnsClassName="grid-cols-2"
        translationNamespace="machiFu"
      />
    </div>
  );
}
