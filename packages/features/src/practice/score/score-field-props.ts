import type { ScoreInputMode } from "../../settings/score-input";
import type { UseScorePracticeAnswerFormResult } from "./use-score-practice-answer-form";

/** 点数の欄（`ScoreField`）の props（web とアプリで共有） */
export interface ScoreFieldProps {
  readonly form: Pick<
    UseScorePracticeAnswerFormResult,
    | "availableScores"
    | "score"
    | "scoreFromKo"
    | "scoreFromOya"
    | "koTsumoPayment"
    | "isOyaTsumo"
    | "setScore"
    | "setScoreFromKo"
    | "setScoreFromOya"
    | "setKoTsumoPayment"
  >;
  readonly disabled: boolean;
  readonly scoreInput: ScoreInputMode;
  readonly isOya: boolean;
  readonly isTsumo: boolean;
  /** 選んだ時点で送られるか（タイルを採点待ちの灰で示す） */
  readonly autoSubmit?: boolean;
}

/** 翻数と符の欄（`HanFuFields`）の props（web とアプリで共有） */
export interface HanFuFieldsProps {
  readonly form: Pick<
    UseScorePracticeAnswerFormResult,
    "han" | "fu" | "setHan" | "setFu" | "isFuRequired"
  >;
  readonly exactHan: boolean;
  readonly allowDoubleYakuman: boolean;
  readonly disabled: boolean;
}
