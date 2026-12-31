"use client";

import { Suspense } from "react";
import { useTranslations } from "next-intl";
import { LocaleHai } from "@/app/[locale]/(user)/_components/locale-hai";
import { useRuleSettingsStore } from "@/app/_hooks/use-rule-settings-store";
import { ChoiceButton } from "../../_components/choice-button";
import { JantouFuKazeContext } from "./jantou-fu-kaze-context";
import { getChoiceFeedbackProps } from "../../_lib/feedback-styles";
import { QuestionGeneratingPlaceholder } from "../../_components/question-generating-placeholder";
import { QuestionPrompt } from "../../_components/question-prompt";
import { useSanmaRuleQuery } from "../../_hooks/use-sanma-rule-query";
import { PRACTICE_SLUG } from "@mahjong-scoring/features/practice-menu-types";
import { useJantouFuBoard } from "@mahjong-scoring/features/practice/jantou-fu/use-jantou-fu-board";
import type { JantouFuQuestionResult } from "@mahjong-scoring/features/practice/jantou-fu/types";
import type { RecordingPracticeBoardProps } from "@mahjong-scoring/features/practice/board-props";

type JantouFuBoardProps = RecordingPracticeBoardProps<JantouFuQuestionResult>;

/**
 * 雀頭符の出題盤面（場風・自風の提示と4択）
 *
 * 出題状態と回答ロジックは `useJantouFuBoard` が持ち、チャレンジ・トレーニング両モードで共有する。
 * セッション管理（タイマー・スコア集計・終了判定）は親の shell が担う。
 *
 * 対局の形式（`?table=`）を `useSearchParams()` で読むため、静的ルートでは
 * この境界の内側だけがクライアント描画になる。
 */
export function JantouFuBoard(props: JantouFuBoardProps) {
  return (
    <Suspense fallback={<GeneratingPlaceholder />}>
      <JantouFuBoardFromQuery {...props} />
    </Suspense>
  );
}

/** 盤面の場所を空けて待つ表示（URL を読む前と、最初の問題を作る前） */
function GeneratingPlaceholder() {
  const t = useTranslations("jantouFu");
  return (
    <QuestionGeneratingPlaceholder
      label={t("generating")}
      boardHeight="jantouFu"
    />
  );
}

/** URL の対局の形式で出題する盤面 */
function JantouFuBoardFromQuery({
  showFeedback,
  isCountingDown = false,
  onAnswer,
  onRecordResult,
  onPresentQuestion,
}: JantouFuBoardProps) {
  const t = useTranslations("jantouFu");
  const sanmaRule = useSanmaRuleQuery(PRACTICE_SLUG.jantouFu);
  const renfonpaiAs4Fu = useRuleSettingsStore((s) => s.renfonpaiAs4Fu);
  const { question, selectedHai, handleSelect } = useJantouFuBoard({
    renfonpaiAs4Fu,
    sanmaRule,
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
      {/* Context */}
      <JantouFuKazeContext
        bakaze={question.context.bakaze}
        jikaze={question.context.jikaze}
      />

      {/* Question */}
      <QuestionPrompt>{t("selectCorrectHead")}</QuestionPrompt>

      {/* Choices */}
      <div className="grid grid-cols-2 gap-3">
        {question.choices.map((choice, i) => (
          <ChoiceButton
            key={`${question.id}-${choice.hai}`}
            index={i}
            onSelect={handleSelect}
            className="flex-col gap-5"
            {...getChoiceFeedbackProps({
              showFeedback,
              isCountingDown,
              isSelected: selectedHai === choice.hai,
              isCorrect: choice.isCorrect,
            })}
          >
            <div className="scale-125">
              <LocaleHai hai={choice.hai} />
            </div>
          </ChoiceButton>
        ))}
      </div>
    </div>
  );
}
