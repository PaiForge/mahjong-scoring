import { allowsDoubleYakuman, type ScoreQuestion } from "@mahjong-scoring/core";

import type { QuestionAnswerRules } from "./score-practice-answer-form-props";

/**
 * その問題でダブル役満（26 翻以上の正解）を認めるか
 * 問題のダブル役満採否
 *
 * 四麻は端末のルール設定に従う。三麻は問題が持つ三麻のルールに従い、端末の
 * 設定を読まない（三麻ではルールの名前が採点をすべて決める。「雀魂」を選んで
 * 四暗刻単騎が出たのに、選択肢にダブル役満が無い、という食い違いを作らない）。
 *
 * 回答フォームの選択肢・回答の判定・結果の翻数の表記が同じ値を見るよう、
 * 3 つともこの関数を通す。
 *
 * @param question - 出題。まだ無ければ端末の設定に従う
 * @param deviceSetting - 端末のルール設定から決まる採否（各アプリの
 *   `useAllowDoubleYakuman`、ストアでは `allowsDoubleYakuman`）
 */
export function questionAllowsDoubleYakuman(
  question: Pick<ScoreQuestion, "sanma" | "ruleConfig"> | undefined,
  deviceSetting: boolean,
): boolean {
  if (question?.sanma === undefined) return deviceSetting;
  return allowsDoubleYakuman(question.ruleConfig);
}

/**
 * その問題で切り上げ満貫（30符4翻・60符3翻を満貫にする）を採るか
 * 問題の切り上げ満貫採否
 *
 * {@link questionAllowsDoubleYakuman} と同じ理由で、四麻は端末のルール設定、
 * 三麻は問題が持つ三麻のルールに従う。回答フォームの点数の選択肢がこれを見る
 * （選択肢は切り上げ満貫の有無で変わる）。
 */
export function questionUsesKiriageMangan(
  question: Pick<ScoreQuestion, "sanma" | "ruleConfig"> | undefined,
  deviceSetting: boolean,
): boolean {
  if (question?.sanma === undefined) return deviceSetting;
  return question.ruleConfig.kiriageMangan === true;
}

/**
 * 三麻の問題の回答フォームに渡すルール
 * 問題の回答欄のルール
 *
 * 四麻の問題は undefined を返し、フォームは端末のルール設定を自分で読む
 * （今までどおり）。三麻の問題は、問題が持つ三麻のルールから決めた値を返す。
 */
export function questionAnswerRules(
  question: Pick<ScoreQuestion, "sanma" | "ruleConfig">,
): QuestionAnswerRules | undefined {
  if (question.sanma === undefined) return undefined;
  return {
    kiriageMangan: questionUsesKiriageMangan(question, false),
    allowDoubleYakuman: questionAllowsDoubleYakuman(question, false),
    sanmaRule: question.sanma.rule,
  };
}
