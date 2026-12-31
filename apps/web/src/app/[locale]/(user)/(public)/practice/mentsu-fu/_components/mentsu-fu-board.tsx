"use client";

import { Suspense, useCallback } from "react";
import { useTranslations } from "next-intl";
import { generateMentsuFuQuestion } from "@mahjong-scoring/core";
import { Furo } from "@pai-forge/mahjong-react-ui";
import { FuChoiceGrid } from "../../_components/fu-choice-grid";
import { PromptLabel } from "../../_components/prompt-label";
import { useFuChoiceBoard } from "@mahjong-scoring/features/practice/use-fu-choice-board";
import { FU_OPTIONS } from "@mahjong-scoring/features/practice/fu-options";
import { QuestionGeneratingPlaceholder } from "../../_components/question-generating-placeholder";
import { QuestionPrompt } from "../../_components/question-prompt";
import { useSanmaRuleQuery } from "../../_hooks/use-sanma-rule-query";
import { PRACTICE_SLUG } from "@mahjong-scoring/features/practice-menu-types";
import { toQuestionResult } from "@mahjong-scoring/features/practice/mentsu-fu/types";
import type { MentsuFuQuestionResult } from "@mahjong-scoring/features/practice/mentsu-fu/types";
import type { RecordingPracticeBoardProps } from "@mahjong-scoring/features/practice/board-props";

type MentsuFuBoardProps = RecordingPracticeBoardProps<MentsuFuQuestionResult>;

/**
 * 面子符の出題盤面（面子の提示と符の選択）
 *
 * 出題状態と回答ロジックを内包し、チャレンジ・トレーニング両モードで共有する。
 *
 * 対局の形式（`?table=`）を `useSearchParams()` で読むため、静的ルートでは
 * この境界の内側だけがクライアント描画になる。
 */
export function MentsuFuBoard(props: MentsuFuBoardProps) {
  return (
    <Suspense fallback={<GeneratingPlaceholder />}>
      <MentsuFuBoardFromQuery {...props} />
    </Suspense>
  );
}

/** 盤面の場所を空けて待つ表示（URL を読む前と、最初の問題を作る前） */
function GeneratingPlaceholder() {
  const t = useTranslations("mentsuFu");
  return (
    <QuestionGeneratingPlaceholder
      label={t("generating")}
      boardHeight="mentsuFu"
    />
  );
}

/** URL の対局の形式で出題する盤面 */
function MentsuFuBoardFromQuery({
  showFeedback,
  isCountingDown = false,
  onAnswer,
  onRecordResult,
  onPresentQuestion,
}: MentsuFuBoardProps) {
  const t = useTranslations("mentsuFu");
  const sanmaRule = useSanmaRuleQuery(PRACTICE_SLUG.mentsuFu);
  const generateQuestion = useCallback(
    () => generateMentsuFuQuestion(undefined, undefined, sanmaRule),
    [sanmaRule],
  );
  const { question, selectedFu, handleSelect } = useFuChoiceBoard({
    generateQuestion,
    options: FU_OPTIONS,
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
      {/* Mentsu display */}
      <div className="flex flex-col items-center gap-4">
        <PromptLabel>{t("mentsuLabel")}</PromptLabel>
        <div className="flex items-center justify-center min-h-16">
          <div className="scale-150 origin-center">
            <Furo mentsu={question.mentsu} furo={question.mentsu.furo} />
          </div>
        </div>
      </div>

      {/* Question */}
      <QuestionPrompt>{t("questionPrompt")}</QuestionPrompt>

      {/* Fu options */}
      <FuChoiceGrid
        options={FU_OPTIONS}
        answer={question.answer}
        selectedFu={selectedFu}
        showFeedback={showFeedback}
        isCountingDown={isCountingDown}
        onSelect={handleSelect}
        columnsClassName="grid-cols-3"
        translationNamespace="mentsuFu"
      />
    </div>
  );
}
