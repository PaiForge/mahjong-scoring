"use client";

import type { HanChoicePracticeFormProps } from "@mahjong-scoring/features/practice/han-choice-answer-form-props";
import { YAKU_HAN_OPTIONS } from "@mahjong-scoring/features/practice/yaku-han/han-options";
import { hanOptionLabel } from "@mahjong-scoring/features/practice/han-option-label";

import { HanChoiceAnswerForm } from "../../_components/han-choice-answer-form";

/**
 * 役翻数練習の回答フォーム
 * 役翻数回答フォーム
 *
 * 1翻〜6翻と役満の選択肢をボタンで表示し、タップで即回答する。
 */
export function YakuHanAnswerForm(props: HanChoicePracticeFormProps) {
  return (
    <HanChoiceAnswerForm
      {...props}
      options={YAKU_HAN_OPTIONS}
      translationNamespace="yakuHanChallenge"
      columnsClassName="grid-cols-4 sm:grid-cols-7"
      renderLabel={hanOptionLabel}
    />
  );
}
