import {
  MentsuType,
  FuroType,
  Tacha,
  type Shuntsu,
  type Koutsu,
  type Kantsu,
} from "@pai-forge/riichi-mahjong";
import { pickMentsuType, type MentsuWeights } from "../shared/pick-mentsu-type";
import {
  randomBool,
  randomInt,
  randomChoice,
  defaultRandomSource,
  type RandomSource,
} from "../../core/random";
import { calculateMentsuFu } from "../../core/score-table-math";
import { isHaiKindId } from "../../core/type-guards";
import type { SanmaRuleId } from "../../rules/sanma";
import { SANMA_FURO } from "../score/utils/shape-generator";
import { tableSuitBases } from "../shared/sanma-table";
import { randomSimple, randomYaochu } from "../shared/tile-random";

/**
 * 面子生成結果
 */
export interface MentsuResult {
  readonly mentsu: Shuntsu | Koutsu | Kantsu;
  readonly fu: number;
}

/**
 * ポン・大明槓の鳴き元を決める
 * 鳴き元選択
 *
 * 四麻は対面に固定する（乱数を引かない）。三麻に対面はいないので、上家か
 * 下家を抽選する。
 */
function pickFuroFrom(
  rng: RandomSource,
  sanma: SanmaRuleId | undefined,
): (typeof Tacha)[keyof typeof Tacha] {
  return sanma === undefined
    ? Tacha.Toimen
    : randomChoice(SANMA_FURO.from, rng);
}

/**
 * ランダムな順子を生成する（0符）
 * 順子生成
 *
 * 三麻ではチーができないので、鳴いた順子は作らない。
 *
 * @param rng - 乱数供給源（既定 `Math.random`）
 * @param sanma - 三麻のルールの名前。省略すると四麻
 */
export function createRandomShuntsu(
  rng: RandomSource = defaultRandomSource,
  sanma?: SanmaRuleId,
): MentsuResult | undefined {
  const base = randomChoice(tableSuitBases(sanma), rng);
  const start = randomInt(0, 6, rng);
  const t1 = base + start;
  const t2 = base + start + 1;
  const t3 = base + start + 2;

  if (!isHaiKindId(t1) || !isHaiKindId(t2) || !isHaiKindId(t3)) {
    return undefined;
  }

  const allowsChi = sanma === undefined || SANMA_FURO.allowsChi;
  const isFuro = allowsChi && randomBool(0.5, rng);
  const hais = [t1, t2, t3] as const;

  const mentsu: Shuntsu = isFuro
    ? {
        type: MentsuType.Shuntsu,
        hais,
        furo: { type: FuroType.Chi, from: Tacha.Kamicha, nakiHai: t1 },
      }
    : { type: MentsuType.Shuntsu, hais };

  return { mentsu, fu: 0 };
}

/**
 * ランダムな刻子を生成する（2〜8符）
 * 刻子生成
 *
 * @param rng - 乱数供給源（既定 `Math.random`）
 * @param sanma - 三麻のルールの名前。省略すると四麻
 */
export function createRandomKoutsu(
  rng: RandomSource = defaultRandomSource,
  sanma?: SanmaRuleId,
): MentsuResult {
  const isYaochu = randomBool(0.5, rng);
  const isOpen = randomBool(0.5, rng);

  const tile = isYaochu
    ? randomYaochu(rng)
    : randomSimple(rng, tableSuitBases(sanma));
  const hais = [tile, tile, tile] as const;

  const mentsu: Koutsu = isOpen
    ? {
        type: MentsuType.Koutsu,
        hais,
        furo: {
          type: FuroType.Pon,
          from: pickFuroFrom(rng, sanma),
          nakiHai: tile,
        },
      }
    : { type: MentsuType.Koutsu, hais };

  const fu = calculateMentsuFu({ isKantsu: false, isOpen, isYaochu });

  return { mentsu, fu };
}

/**
 * ランダムな槓子を生成する（8〜32符）
 * 槓子生成
 *
 * @param rng - 乱数供給源（既定 `Math.random`）
 * @param sanma - 三麻のルールの名前。省略すると四麻
 */
export function createRandomKantsu(
  rng: RandomSource = defaultRandomSource,
  sanma?: SanmaRuleId,
): MentsuResult {
  const isYaochu = randomBool(0.5, rng);
  const isOpen = randomBool(0.5, rng);

  const tile = isYaochu
    ? randomYaochu(rng)
    : randomSimple(rng, tableSuitBases(sanma));
  const hais = [tile, tile, tile, tile] as const;

  const mentsu: Kantsu = isOpen
    ? {
        type: MentsuType.Kantsu,
        hais,
        furo: {
          type: FuroType.Daiminkan,
          from: pickFuroFrom(rng, sanma),
          nakiHai: tile,
        },
      }
    : { type: MentsuType.Kantsu, hais };

  const fu = calculateMentsuFu({ isKantsu: true, isOpen, isYaochu });

  return { mentsu, fu };
}

/**
 * 重み付きでランダムな面子を生成する
 * 面子ランダム生成
 *
 * @param weights - 面子種別の確率重み
 * @param rng - 乱数供給源（既定 `Math.random`）
 * @param sanma - 三麻のルールの名前。省略すると四麻
 */
export function createRandomMentsu(
  weights: Readonly<MentsuWeights>,
  rng: RandomSource = defaultRandomSource,
  sanma?: SanmaRuleId,
): MentsuResult {
  switch (pickMentsuType(weights, rng)) {
    case "shuntsu":
      return createRandomShuntsu(rng, sanma) ?? createRandomKoutsu(rng, sanma);
    case "koutsu":
      return createRandomKoutsu(rng, sanma);
    case "kantsu":
      return createRandomKantsu(rng, sanma);
  }
}
