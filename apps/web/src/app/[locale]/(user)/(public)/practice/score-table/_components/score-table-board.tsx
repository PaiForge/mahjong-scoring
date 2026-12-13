"use client";

import { scoreTableFocusOf } from "@mahjong-scoring/features/score-table/focus";
import { AnswerReviewPanel } from "../../_components/answer-review-panel";
import { FeedbackFrame } from "../../_components/feedback-frame";
import { ScoreTableExcerptDisclosure } from "../../_components/score-table-excerpt-disclosure";
import { ScoreTablePrompt } from "./score-table-prompt";
import { ScoreTableAnswerForm } from "./score-table-answer-form";
import { useScoreTableAnswer } from "@mahjong-scoring/features/practice/score-table/use-score-table-answer";
import type { ScoreTableBoardProps } from "@mahjong-scoring/features/practice/score-table/board-props";

/**
 * 点数表早引きの出題盤面（条件の提示と点数の回答）
 *
 * 出題状態は呼び出し側（`useScoreTableQuestion`）が保持し、本コンポーネントは
 * 与えられた問題の提示と回答（`useScoreTableAnswer`）のみを行う。チャレンジ・トレーニング両モードで共有する。
 */
export function ScoreTableBoard({
  question,
  onAdvance,
  showFeedback,
  isCountingDown = false,
  isTraining = false,
  lastAnswerCorrect,
  onAnswer,
  onRecordResult,
  onPresentQuestion,
}: ScoreTableBoardProps) {
  const { handleSubmit, showAnswer, showBreakdown } = useScoreTableAnswer({
    question,
    onAdvance,
    showFeedback,
    lastAnswerCorrect,
    onAnswer,
    onRecordResult,
    onPresentQuestion,
  });

  return (
    <div className="mt-6 space-y-6">
      {/* Question display */}
      <FeedbackFrame
        showFeedback={showFeedback}
        lastAnswerCorrect={lastAnswerCorrect}
        className="space-y-4 p-6"
      >
        <ScoreTablePrompt
          isOya={question.isOya}
          isTsumo={question.isTsumo}
          han={question.han}
          fu={question.fu}
          revealedAnswer={showAnswer ? question.correctAnswer : undefined}
        />
      </FeedbackFrame>

      {/* Answer form */}
      <ScoreTableAnswerForm
        question={question}
        onSubmit={handleSubmit}
        disabled={showFeedback || isCountingDown}
        isTraining={isTraining}
      />

      {/* 正解が点数表のどこに載っているかは、他の点数系の盤面と同じく末尾の
          答え合わせの面で抜粋を開いて見せる（出題条件の行の真下に開くと回答欄が
          動く）。問題ごとに作り直して閉じた状態へ戻す */}
      {showBreakdown && (
        <AnswerReviewPanel>
          <ScoreTableExcerptDisclosure
            key={`${question.isOya}-${question.isTsumo}-${question.han}-${question.fu}`}
            focus={scoreTableFocusOf(question)}
          />
        </AnswerReviewPanel>
      )}
    </div>
  );
}
