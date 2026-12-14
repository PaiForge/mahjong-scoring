"use client";

import { HanChoiceAnswerForm } from "../../_components/han-choice-answer-form";
import {
  HAN_COUNT_OPTIONS,
  hanCountOptionLabel,
} from "@mahjong-scoring/features/practice/han-count/han-options";

interface HanCountAnswerFormProps {
  /** 正解（`toHanCountAnswer` で区分に丸めた値） */
  readonly correctHan: number;
  /** フォームリセット用のインデックス（問題が変わるたびにインクリメントされる） */
  readonly questionIndex: number;
  /** フィードバック表示中かどうか */
  readonly showFeedback: boolean;
  readonly onSubmit: (han: number) => void;
  readonly disabled?: boolean;
}

/**
 * 翻数即答練習の回答フォーム
 * 翻数回答フォーム
 *
 * 1〜4翻と満貫・跳満・倍満・三倍満・役満の選択肢をボタンで表示し、タップで即回答する。
 * 9 択を 5 列に並べ、1 段目に 1〜4翻と満貫、2 段目に跳満以上が入る。
 */
export function HanCountAnswerForm(props: HanCountAnswerFormProps) {
  return (
    <HanChoiceAnswerForm
      {...props}
      options={HAN_COUNT_OPTIONS}
      translationNamespace="hanCountChallenge"
      columnsClassName="grid-cols-5"
      renderLabel={hanCountOptionLabel}
    />
  );
}
