import type { MentsuFuQuestion } from "./types";
import { defaultIdGenerator, type IdGenerator } from "../../core/id";
import { defaultRandomSource, type RandomSource } from "../../core/random";
import type { SanmaRuleId } from "../../rules/sanma";
import { createRandomMentsu } from "./mentsu-factory";
import type { MentsuWeights } from "../shared/pick-mentsu-type";

/** 面子符練習の出題重み（20% 順子, 50% 刻子, 残り30% 槓子） */
const MENTSU_FU_WEIGHTS: MentsuWeights = { shuntsu: 0.2, koutsu: 0.5 };

/**
 * 面子の符計算問題を生成する
 * 面子符問題ジェネレータ
 *
 * @param idGen - 問題 ID の採番（既定 crypto.randomUUID）
 * @param rng - 乱数供給源（既定 Math.random）
 * @param sanma - 三麻で出題するときのルールの名前（既定: 四麻）
 */
export function generateMentsuFuQuestion(
  idGen: IdGenerator = defaultIdGenerator,
  rng: RandomSource = defaultRandomSource,
  sanma?: SanmaRuleId,
): MentsuFuQuestion {
  const result = createRandomMentsu(MENTSU_FU_WEIGHTS, rng, sanma);
  return {
    id: idGen(),
    mentsu: result.mentsu,
    answer: result.fu,
  };
}
