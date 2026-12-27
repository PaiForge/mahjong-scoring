import type { HanChoicePracticeFormProps } from "@mahjong-scoring/features/practice/han-choice-answer-form-props";
import {
  HAN_COUNT_OPTIONS,
  hanCountOptionLabel,
} from "@mahjong-scoring/features/practice/han-count/han-options";

import { HanChoiceAnswerForm } from "../../components/han-choice-answer-form";

/**
 * 翻数即答練習の回答フォーム（web の `HanCountAnswerForm`）
 * 翻数回答フォーム
 *
 * 1〜4翻と満貫・跳満・倍満・三倍満・役満の選択肢をボタンで表示し、タップで即回答する。
 * 9 択を 5 列に並べ、1 段目に 1〜4翻と満貫、2 段目に跳満以上が入る。
 */
export function HanCountAnswerForm(props: HanChoicePracticeFormProps) {
  return (
    <HanChoiceAnswerForm
      {...props}
      options={HAN_COUNT_OPTIONS}
      translationNamespace="hanCountChallenge"
      columns={5}
      renderLabel={hanCountOptionLabel}
    />
  );
}
