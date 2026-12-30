import {
  HaiKind,
  type HaiKindId,
  type NukiPeiCount,
} from "@pai-forge/riichi-mahjong";
import { HaiUsageTracker } from "../../core/hai-tracker";
import { randomFloat, type RandomSource } from "../../core/random";
import { isHaiKindId } from "../../core/type-guards";
import {
  SANMA_RULES,
  sanmaUnusedHais,
  type SanmaRule,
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
