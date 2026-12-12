"use client";

import { useState } from "react";
import { heldAnswerMode } from "./answer-mode";
import type { ScorePracticeModeFlags } from "./generator-options";

/**
 * いまの問題に効く答え方を返す（和了形・聴牌形の盤面が共有する）
 *
 * 答え合わせの前は保存した設定 `saved` をそのまま返すので、解答中に切り替えると
 * その問題から効く（入力のやり直しは盤面の責任: 和了形は `answerModeKey` を回答欄の
 * key にし、聴牌形は `resetCellAnswers` を呼ぶ）。答え合わせ中（`isLocked`。和了形の
 * `isAnswered`・聴牌形の `phase === "result"`）は、ロックに入った時点の値を返し続け、
 * 切り替えは次の問題から効く。表示中の答え合わせを新しい答え方で描くと、判定時に
 * 問われていなかった欄が不正解に見えるため。
 *
 * 保持中の値は effect ではなく render 中に合わせる（React の「prop の変化で state を
 * 調整する」パターン。effect だと 1 度古い答え方で描いてから直すことになる）。
 */
export function useQuestionAnswerMode(
  saved: ScorePracticeModeFlags,
  isLocked: boolean,
): ScorePracticeModeFlags {
  const [held, setHeld] = useState(saved);
  const next = heldAnswerMode(held, saved, isLocked);
  if (next !== held) setHeld(next);
  return next;
}
