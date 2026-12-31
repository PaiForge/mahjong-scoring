import type {
  QuestionGeneratorOptions,
  SanmaRuleId,
  ScoreJudgementMode,
  ScoreRange,
} from "@mahjong-scoring/core";

import {
  HAND_SHAPE_FURO,
  HAND_SHAPE_MENZEN,
  type HandShape,
} from "./hand-shape-param";

/** 点数の無限訓練（score / tenpai-score）が出題条件として組むオプション */
export type ScoreGeneratorOptions = Pick<
  QuestionGeneratorOptions,
  | "allowedRanges"
  | "includeParent"
  | "includeChild"
  | "requiredYaku"
  | "includeFuro"
  | "requireFuro"
  | "sanma"
>;

/** 出題条件の元になる絞り込み（web は URL、モバイルは設定ストアから読む） */
export interface ScoreGeneratorConditions {
  /** 満貫未満を出す */
  readonly includeNonMangan: boolean;
  /** 満貫以上を出す */
  readonly includeManganPlus: boolean;
  /** 親の和了を出す */
  readonly includeParent: boolean;
  /** 子の和了を出す */
  readonly includeChild: boolean;
  /** 出題する役（OR）。空なら絞り込みなし */
  readonly requiredYaku: readonly string[];
  /** 手の形の絞り込み。undefined は門前・副露の両方 */
  readonly handShape: HandShape;
  /**
   * 三麻で出題するときの三麻のルール。省略・undefined は四麻
   *
   * 和了形の点数計算だけが渡す（聴牌形の点数計算は三麻に対応していない）
   */
  readonly sanmaRule?: SanmaRuleId;
}

/**
 * 絞り込みから問題生成オプションを組む
 * 出題条件組み立て
 *
 * 絞り込みが無い軸も、キーを省かず既定値を明示的に入れる。出題条件のストアの
 * `setOptions` はマージなので、キーを省くと前回の絞り込み（役・手の形）が残る。
 */
export function buildScoreGeneratorOptions(
  conditions: ScoreGeneratorConditions,
): ScoreGeneratorOptions {
  const allowedRanges: ScoreRange[] = [];
  if (conditions.includeNonMangan) allowedRanges.push("nonMangan");
  if (conditions.includeManganPlus) allowedRanges.push("manganPlus");

  return {
    allowedRanges,
    includeParent: conditions.includeParent,
    includeChild: conditions.includeChild,
    includeFuro: conditions.handShape !== HAND_SHAPE_MENZEN,
    requireFuro: conditions.handShape === HAND_SHAPE_FURO,
    requiredYaku:
      conditions.requiredYaku.length > 0 ? conditions.requiredYaku : undefined,
    sanma: conditions.sanmaRule,
  };
}

/**
 * 点数の無限訓練で利用者が設定で選ぶ判定モード（web とモバイルに共通）
 * 無限訓練の判定モード
 *
 * ダブル役満を認めるか（`allowDoubleYakuman`）はルール設定から決まるので含めない。
 */
export type ScorePracticeModeFlags = Pick<
  ScoreJudgementMode,
  "requireYaku" | "requireHanFu" | "exactHan" | "requireFuForMangan"
>;
