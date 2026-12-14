"use client";

import type { ScoreQuestion } from "@mahjong-scoring/core";
import type { RecordingPracticeBoardProps } from "../board-props";
import { useQuestionAnswer } from "../use-question-answer";
import { useTrainingMode } from "../use-training-mode";
import { toHanCountAnswer } from "./han-options";
import { toHanCountQuestionResult, type HanCountQuestionResult } from "./types";

interface UseHanCountAnswerResult {
  readonly handleSubmit: (userHan: number) => void;
  /**
   * 正解（{@link toHanCountAnswer} で区分に丸めたもの）。選択肢が 1〜4翻と
   * 区分のため、正解の提示（ハイライト・内訳の結論）も丸めた値で行う
   */
  readonly correctHan: number;
  /**
   * 翻数の内訳を出すか。トレーニングでは開示時も回答後の停止中も出す
   * （どちらも答え合わせの局面）。チャレンジには出さない
   */
  readonly showBreakdown: boolean;
}

/**
 * 翻数即答の回答処理
 * 翻数即答回答
 *
 * 出題状態（`useGeneratedScoreQuestion`）は web ではビューが持って盤面へ渡し、
 * モバイルでは盤面が持つ。どちらもここで採点・記録と答え合わせの判定を行う。
 * 5翻以上の正解は区分のしきい値の翻数に丸めて判定・記録する
 * （`toHanCountQuestionResult` が丸める）。丸めないと正解できない問題になる。
 */
export function useHanCountAnswer({
  question,
  advanceQuestion,
  ...handlers
}: Pick<
  RecordingPracticeBoardProps<HanCountQuestionResult>,
  "showFeedback" | "onAnswer" | "onRecordResult" | "onPresentQuestion"
> & {
  readonly question: ScoreQuestion | undefined;
  readonly advanceQuestion: () => void;
}): UseHanCountAnswerResult {
  const handleSubmit = useQuestionAnswer({
    question,
    advanceQuestion,
    toResult: toHanCountQuestionResult,
    ...handlers,
  });
  const { isRevealed, isHolding } = useTrainingMode();

  return {
    handleSubmit,
    correctHan:
      question === undefined ? 0 : toHanCountAnswer(question.answer.han),
    showBreakdown: isRevealed || isHolding,
  };
}
