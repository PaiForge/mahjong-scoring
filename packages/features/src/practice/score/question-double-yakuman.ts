import { allowsDoubleYakuman, type ScoreQuestion } from "@mahjong-scoring/core";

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
