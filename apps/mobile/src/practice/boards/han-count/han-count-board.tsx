import { useMemo } from "react";
import { useTranslations } from "use-intl";
import type { SanmaRuleId } from "@mahjong-scoring/core";
import { tehaiContextOf } from "@mahjong-scoring/features/board/score-question-context";
import { hanCountGenerateOptions } from "@mahjong-scoring/features/practice/han-count/generate-options";
import { buildSanmaHanNotes } from "@mahjong-scoring/features/results/sanma-result-notes";
import { type HanCountQuestionResult } from "@mahjong-scoring/features/practice/han-count/types";

import { TehaiDisplay } from "../../../board/tehai-display";
import { TehaiMentsuBreakdown } from "../../../board/tehai-mentsu-breakdown";
import type { RecordingPracticeBoardProps } from "@mahjong-scoring/features/practice/board-props";
import { QuestionPlaceholder } from "../../components/question-placeholder";
import { HanBreakdown } from "./han-breakdown";
import { AnswerReviewPanel } from "../../components/answer-review-panel";
import { SanmaResultNotesPanel } from "../../components/sanma-result-notes-panel";
import { HanCountAnswerForm } from "./han-count-answer-form";
import { useHanCountAnswer } from "@mahjong-scoring/features/practice/han-count/use-han-count-answer";
import { useGeneratedScoreQuestion } from "@mahjong-scoring/features/practice/use-generated-score-question";
import { SessionPanes } from "../../../components/session-panes";
import { CountdownCover } from "../../components/countdown-cover";

/**
 * 翻数即答の出題盤面（手牌の提示と翻数入力）
 *
 * web の `HanCountBoard` の移植。出題状態を持ち（回答ロジックは `useHanCountAnswer`）、チャレンジ・
 * トレーニング両モードで共有する（web は URL を読む `HanCountBoardFromQuery` が
 * 出題状態を持って渡すが、モバイルは画面が URL を読んで渡すので盤面が持つ）。
 *
 * トレーニングの答え合わせでは、選択肢の下に面子分解と翻数の内訳を足す
 * （閉じた状態から始め、開いても伸びるのは下方向だけ）。チャレンジには出さない。
 */
export function HanCountBoard({
  sanmaRule,
  showFeedback,
  isCountingDown = false,
  onAnswer,
  onRecordResult,
  onPresentQuestion,
}: RecordingPracticeBoardProps<HanCountQuestionResult> & {
  /** 三麻のルール。四麻は undefined */
  readonly sanmaRule: SanmaRuleId | undefined;
}) {
  const t = useTranslations("hanCountChallenge");
  const tAgariScore = useTranslations("agariScore");
  const generateOptions = useMemo(
    () => hanCountGenerateOptions(sanmaRule),
    [sanmaRule],
  );
  const { question, questionIndex, advanceQuestion } =
    useGeneratedScoreQuestion(generateOptions);
  const { handleSubmit, correctHan, showBreakdown } = useHanCountAnswer({
    question,
    advanceQuestion,
    showFeedback,
    onAnswer,
    onRecordResult,
    onPresentQuestion,
  });

  if (!question) {
    return <QuestionPlaceholder label={t("generating")} />;
  }

  return (
    <SessionPanes
      gap={16}
      question={
        <CountdownCover>
          <TehaiDisplay
            tehai={question.tehai}
            context={tehaiContextOf(question)}
          />
        </CountdownCover>
      }
    >
      <HanCountAnswerForm
        correctHan={correctHan}
        questionIndex={questionIndex}
        showFeedback={showFeedback}
        onSubmit={handleSubmit}
        disabled={showFeedback || isCountingDown}
      />

      {/* 面子分解は正解開示の一部。回答中に見せると答えが割れるため止まって
          いる間だけ出す。置き場所が末尾なのは、開示の瞬間に回答欄を動かさないため。
          内訳と 1 枚の面に入れ、直下の「次の問題へ」と境目を付ける */}
      {showBreakdown && (
        <AnswerReviewPanel>
          <TehaiMentsuBreakdown tehai={question.tehai} context={question} />
          <HanBreakdown
            yakuDetails={question.yakuDetails}
            correctHan={correctHan}
            surface="sunken"
          />
        </AnswerReviewPanel>
      )}
      {showBreakdown && (
        <SanmaResultNotesPanel
          notes={buildSanmaHanNotes(question, tAgariScore)}
        />
      )}
    </SessionPanes>
  );
}
