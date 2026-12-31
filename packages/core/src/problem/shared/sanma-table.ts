import {
  HaiKind,
  type HaiKindId,
  type Kazehai,
  type NukiPeiCount,
} from "@pai-forge/riichi-mahjong";
import { ALL_HAI_KINDS, KAZEHAI, SUIT_BASES } from "../../core/constants";
import { HaiUsageTracker } from "../../core/hai-tracker";
import { randomFloat, type RandomSource } from "../../core/random";
import { isHaiKindId } from "../../core/type-guards";
import {
  SANMA_JIKAZE,
  SANMA_RULES,
  sanmaUnusedHais,
  type SanmaRule,
  type SanmaRuleId,
  type SanmaScene,
} from "../../rules/sanma";

/** 牌種ごとの枚数 */
const HAI_COPIES = 4;

/**
 * 卓の牌の残りを数えるトラッカーを、対局の形式に合わせた初期状態で作る
 * 卓の牌管理生成
 *
 * 四麻（`sanma` なし）は 136 枚すべてが残った状態。三麻は、卓に無い牌種
 * （二萬〜八萬）を使い切った状態にし、抜いた北を使用済みに数える。
 *
 * 手牌・和了牌・ドラ表示牌・裏ドラ表示牌を引くトラッカーは、すべてこの関数で
 * 作ること。どれか 1 つでも素のトラッカーから始めると、「表示牌が五萬」
 * 「北を 4 枚抜いたのに手牌にも北」のような、三麻に無い盤面が出る。
 */
export function createTableTracker(sanma?: SanmaScene): HaiUsageTracker {
  if (sanma === undefined) return new HaiUsageTracker();
  const unused = sanmaUnusedHais(SANMA_RULES[sanma.rule]).map(
    (hai): readonly [HaiKindId, number] => [hai, HAI_COPIES],
  );
  const pei = HaiKind.Pei;
  return new HaiUsageTracker(
    isHaiKindId(pei) ? [...unused, [pei, sanma.nukiPeiCount]] : unused,
  );
}

/**
 * 抜いた北の枚数ごとの出題の割合（0 枚から順）
 *
 * 実戦の分布ではなく、出題としての配分。抜きドラの数え方を練習する場なので
 * 1 枚以上を 7 割にし、0 枚（四麻と同じ数え方で済む手）も 3 割残す。3〜4 枚は
 * 翻が跳ねて満貫以上ばかりになるため少なくする。
 */
const NUKI_PEI_WEIGHTS: readonly (readonly [NukiPeiCount, number])[] = [
  [0, 0.3],
  [1, 0.3],
  [2, 0.25],
  [3, 0.1],
  [4, 0.05],
];

/**
 * 抜いた北の枚数を抽選する
 * 抜きドラ枚数抽選
 *
 * 北を抜かないルールでは乱数を引かずに 0 を返す。
 */
export function drawNukiPeiCount(
  rule: Pick<SanmaRule, "nukiDora">,
  rng: RandomSource,
): NukiPeiCount {
  if (!rule.nukiDora) return 0;
  let rest = randomFloat(rng);
  for (const [count, weight] of NUKI_PEI_WEIGHTS) {
    if (rest < weight) return count;
    rest -= weight;
  }
  return 0;
}

/**
 * 抜きドラを扱わない出題（符・役の練習）の局面を作る
 * 北抜きなしの三麻局面
 *
 * 抜いた北は符にも役にも効かず、これらの問題は抜いた北を盤面に出さない。
 * 0 枚に固定し、北 4 枚がすべて手牌・表示牌に使える状態にする（枚数を抽選
 * すると、見えない理由で北が出にくくなるだけになる）。
 */
export function sanmaSceneWithoutNukiPei(
  rule: SanmaRuleId | undefined,
): SanmaScene | undefined {
  return rule === undefined ? undefined : { rule, nukiPeiCount: 0 };
}

/**
 * その卓にある牌種（ID の昇順）
 * 卓の牌種
 *
 * 枚数を数えない出題（待ちの符・雀頭の符のように牌を数枚だけ見せるもの）が
 * 牌を選ぶときの候補。手牌を組む出題は {@link createTableTracker} を使う。
 *
 * @param sanma - 三麻のルールの名前。省略すると四麻（34 種すべて）
 */
export function tableHais(sanma?: SanmaRuleId): readonly HaiKindId[] {
  if (sanma === undefined) return ALL_HAI_KINDS;
  const unused = new Set(sanmaUnusedHais(SANMA_RULES[sanma]));
  return ALL_HAI_KINDS.filter((hai) => !unused.has(hai));
}

/** 1 つの花色の牌種の数（1〜9） */
const SUIT_LENGTH = 9;

/**
 * 1〜9 がそろっている花色（1 の牌の ID）
 * 順子を作れる花色
 *
 * 順子・塔子・中張牌はここから選ぶ。一萬・九萬しか無い三麻の萬子は、順子も
 * 中張牌も作れないので入らない（么九牌としては {@link tableHais} に残る）。
 *
 * @param sanma - 三麻のルールの名前。省略すると四麻（萬子・筒子・索子）
 */
export function tableSuitBases(sanma?: SanmaRuleId): readonly HaiKindId[] {
  if (sanma === undefined) return SUIT_BASES;
  const unused = sanmaUnusedHais(SANMA_RULES[sanma]);
  return SUIT_BASES.filter(
    (base) => !unused.some((hai) => hai >= base && hai < base + SUIT_LENGTH),
  );
}

/**
 * その卓にいる家の風（自風の候補）
 * 卓の自風
 *
 * @param sanma - 三麻のルールの名前。省略すると四麻（東南西北）
 */
export function tableJikaze(sanma?: SanmaRuleId): readonly Kazehai[] {
  return sanma === undefined ? KAZEHAI : SANMA_JIKAZE;
}

/**
 * 連風牌の雀頭を 4 符とするかを決める
 * 連風牌ルール解決
 *
 * 三麻では三麻のルールが決め、端末の設定（`/preferences`）は読まない
 * （`SanmaRule` の TSDoc）。
 *
 * @param renfonpaiAs4Fu - 端末の設定（四麻のときだけ使う）
 * @param sanma - 三麻のルールの名前。省略すると四麻
 */
export function resolveRenfonpaiAs4Fu(
  renfonpaiAs4Fu: boolean,
  sanma?: SanmaRuleId,
): boolean {
  return sanma === undefined
    ? renfonpaiAs4Fu
    : SANMA_RULES[sanma].renfonpaiAs4Fu;
}
