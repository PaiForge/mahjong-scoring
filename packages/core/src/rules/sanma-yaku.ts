import { SCORE_YAKU_NAME_MAP } from "../core/yaku-names";
import { SANMA_RULES, type SanmaRule, type SanmaRuleId } from "./sanma";

/**
 * そのルールの三麻で成立しない役（日本語の表示名）
 * 三麻の不成立役
 *
 * - 三色同順: 二萬〜八萬が無いので萬子の順子を作れず、3 色がそろわない。
 *   萬子をすべて使う三麻（`manzu: "all"`）なら、チーが無くても門前で作れるので
 *   外さない
 * - 役牌 北: 北家がいないので自風にならず、出題する場風は東・南だけ。北を全員の
 *   役牌とするルールは扱わない（`SANMA_RULES` の TSDoc）ので、北は常にオタ風
 *
 * 残りの役はすべて成立する（役ごとの和了形を `sanma-yaku.test.ts` が持つ）。
 * 成立しなさそうに見えて成立するもの:
 *
 * - 三色同刻: 一萬・九萬の刻子があるので、1 と 9 で作れる
 * - 国士無双・清老頭・混老頭・混全帯么九・純全帯么九: 使う萬子は一萬・九萬だけ
 * - 小四喜・大四喜・字一色: 抜かずに手に残した北を使える（オタ風でも四喜和の
 *   面子には数える）
 * - 一気通貫・一盃口・二盃口・平和・九蓮宝燈・清一色: 筒子・索子で作れる。
 *   チーが無いので、一気通貫の順子は必ず手の内で作る。それでも残りの 1 面子を
 *   ポン・槓すれば食い下がって 1 翻になるので、鳴きの翻数も三麻に残る
 */
export function sanmaUnattainableYaku(
  rule: Pick<SanmaRule, "manzu">,
): readonly string[] {
  const { SanshokuDoujun: sanshokuDoujun, Pei: yakuhaiPei } =
    SCORE_YAKU_NAME_MAP;
  return rule.manzu === "routou" ? [sanshokuDoujun, yakuhaiPei] : [yakuhaiPei];
}

/**
 * 役名の並びから、その卓で成立しない役を除く
 * 卓の役の絞り込み
 *
 * 役の選択肢（`YAKU_OPTIONS`・利用者が並べ替えた順）を三麻で出すときに通す。
 * 並びは変えない。四麻（`sanma` なし）では渡した並びをそのまま返す。
 *
 * @param yakuNames - 役名（日本語の表示名）の並び
 * @param sanma - 三麻のルールの名前。省略すると四麻
 */
export function filterYakuForTable(
  yakuNames: readonly string[],
  sanma?: SanmaRuleId,
): readonly string[] {
  if (sanma === undefined) return yakuNames;
  const unattainable = sanmaUnattainableYaku(SANMA_RULES[sanma]);
  return yakuNames.filter((name) => !unattainable.includes(name));
}
