import {
  sortHaiCodes,
  validateTehai14,
  type HaiKindId,
  type Tehai14,
} from "@pai-forge/riichi-mahjong";
import {
  randomChoice,
  defaultRandomSource,
  type RandomSource,
} from "../../../core/random";
import type { SanmaScene } from "../../../rules/sanma";
import { createTableTracker } from "../../shared/sanma-table";
import { generateToitsu } from "../utils/shape-generator";

/**
 * 七対子生成結果
 */
export interface ChiitoiTehaiResult {
  readonly tehai: Tehai14;
  readonly agariHai: HaiKindId;
}

/**
 * 七対子をランダムに生成する
 * 七対子生成
 *
 * @param rng - 乱数供給源（既定 `Math.random`）
 * @param sanma - 三麻の局面。省略すると四麻
 */
export function generateChiitoiTehai(
  rng: RandomSource = defaultRandomSource,
  sanma?: SanmaScene,
): ChiitoiTehaiResult | undefined {
  const tracker = createTableTracker(sanma);
  const pairs: HaiKindId[] = [];

  // 7つの対子を生成
  for (let i = 0; i < 7; i++) {
    const hai = generateToitsu(tracker, rng);
    if (hai === undefined) return undefined;
    pairs.push(hai, hai);
  }

  // 理牌
  const closedHais = sortHaiCodes(pairs);

  // 和了牌を決定
  const agariHai = randomChoice(closedHais, rng);

  const tehai = { closed: closedHais, exposed: [] as const };
  const result = validateTehai14(tehai);
  if (result.isErr()) return undefined;
  return { tehai: result.value, agariHai };
}
