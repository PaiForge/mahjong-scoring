"use client";

import {
  yakuAnswerRecordOfNames,
  type YakuAnswerRecord,
} from "../../yaku-weakness/record";
import { useCallback, useRef, useState } from "react";
import { generateYakuQuestionInRange } from "@mahjong-scoring/core";
import type {
  SanmaRuleId,
  YakuQuestion,
  YakuRange,
} from "@mahjong-scoring/core";
import type { QuestionBoardHandlers } from "../board-props";
import { notifyListener } from "../notify-listener";
import { useGeneratedQuestion } from "../use-generated-question";
import { useGradeAndRecord } from "../use-grade-answer";
import { usePresentQuestion } from "../use-present-question";
import { useRegisterAdvance, useTrainingMode } from "../use-training-mode";
import { toQuestionResult, type YakuQuestionResult } from "./types";

/** 出題中の問題を回答なしの結果に組む（時間切れの届け出用） */
function toUnansweredResult(question: YakuQuestion): YakuQuestionResult {
  return toQuestionResult(question, undefined);
}

/** 選んだ役を配列にして結果を組む（採点に送る回答も配列） */
function toResult(
  question: YakuQuestion,
  selected: readonly string[],
): YakuQuestionResult {
  return toQuestionResult(question, selected);
}

const EMPTY_SELECTION: ReadonlySet<string> = new Set();

interface UseYakuBoardResult {
  /** 現在の問題。最初の問題はクライアントで生成するため、それまでは undefined */
  readonly question: YakuQuestion | undefined;
  readonly selectedYaku: ReadonlySet<string>;
  /** 出題番号（一覧のスクロール位置を問題ごとに戻す `key`） */
  readonly questionIndex: number;
  /**
   * 答え合わせを出すか（トレーニングで止まっている間だけ。開示・回答後の
   * どちらでも）。チャレンジは制限時間内に解き続ける形式で、出しても読む間も
   * なく次の問題へ変わるため出さない
   */
  readonly showAnswer: boolean;
  readonly handleToggleYaku: (yakuName: string) => void;
  readonly handleSubmit: () => void;
}

/**
 * 役判定の練習の出題状態と回答ロジック
 * 役判定ボード
 *
 * 出題範囲（正解の役の門前翻数）に収まる問題を出し、役の複数選択・一括の
 * 採点・結果の記録・次問への差し替えを持つ。盤面は描画だけをする。チャレンジ・トレーニングの両モードと、
 * web・モバイルの両方で共有する。
 */
export function useYakuBoard({
  range,
  sanmaRule,
  showFeedback,
  onAnswer,
  onRecordResult,
  onPresentQuestion,
  onYakuAnswered,
}: QuestionBoardHandlers<YakuQuestionResult> & {
  /** 出題範囲（URL のバリアントから引く） */
  readonly range: YakuRange;
  /** 三麻で出題するルール。四麻は undefined */
  readonly sanmaRule: SanmaRuleId | undefined;
  /**
   * 解答を確定したときに、役ごとの結果（選べた・見落とした・誤って選んだ）を渡す
   * （苦手な役の記録へ送る入口。チャレンジでもトレーニングでも呼ぶ）
   *
   * 三麻では呼ばない。苦手な役は四麻の成績で、三麻は役の出やすさも選択肢も
   * 違うため混ぜない（和了形の点数計算の三麻と同じ扱い）
   */
  readonly onYakuAnswered?: (record: YakuAnswerRecord) => void;
}): UseYakuBoardResult {
  const generateQuestion = useCallback(
    (): YakuQuestion | undefined =>
      generateYakuQuestionInRange(range, undefined, undefined, sanmaRule),
    [range, sanmaRule],
  );
  const [question, setQuestion] = useGeneratedQuestion(generateQuestion);
  const [selectedYaku, setSelectedYaku] =
    useState<ReadonlySet<string>>(EMPTY_SELECTION);
  const [questionIndex, setQuestionIndex] = useState(0);

  const advanceQuestion = useCallback(() => {
    setQuestion(generateQuestion());
    setSelectedYaku(EMPTY_SELECTION);
    setQuestionIndex((index) => index + 1);
  }, [setQuestion, generateQuestion]);

  useRegisterAdvance(question === undefined ? undefined : advanceQuestion);
  usePresentQuestion(question, toUnansweredResult, onPresentQuestion);

  const submitted = useRef<YakuQuestion | undefined>(undefined);
  const gradeAndRecord = useGradeAndRecord(toResult, {
    onRecordResult(result) {
      onRecordResult?.(result);
      // サーバー採点では回答前の正解は空。受理された採点結果だけを記録する。
      const { correctYakuNames, selectedYakuNames } = result;
      if (sanmaRule !== undefined) return;
      if (!onYakuAnswered || !selectedYakuNames) return;
      notifyListener("onYakuAnswered", () => {
        const record = yakuAnswerRecordOfNames(
          correctYakuNames,
          selectedYakuNames,
        );
        if (record) onYakuAnswered(record);
      });
    },
    onAnswer,
    advance: advanceQuestion,
  });

  const { isRevealed, isHolding } = useTrainingMode();
  const showAnswer = isRevealed || isHolding;

  const handleToggleYaku = useCallback(
    (yakuName: string) => {
      if (showFeedback) return;
      setSelectedYaku((prev) => {
        const next = new Set(prev);
        if (next.has(yakuName)) {
          next.delete(yakuName);
        } else {
          next.add(yakuName);
        }
        return next;
      });
    },
    [showFeedback],
  );

  const handleSubmit = useCallback(() => {
    if (!question || showFeedback || selectedYaku.size === 0) return;
    if (submitted.current === question) return;
    submitted.current = question;
    if (!gradeAndRecord(question, [...selectedYaku]))
      submitted.current = undefined;
  }, [question, selectedYaku, showFeedback, gradeAndRecord]);

  return {
    question,
    selectedYaku,
    questionIndex,
    showAnswer,
    handleToggleYaku,
    handleSubmit,
  };
}
