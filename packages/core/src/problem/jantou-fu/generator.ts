import { HaiKind, type HaiKindId } from "@pai-forge/riichi-mahjong";
import type { JantouFuQuestion } from "./types";
import {
  randomChoice,
  shuffle,
  defaultRandomSource,
  type RandomSource,
} from "../../core/random";
import { BAKAZE_OPTIONS, KAZEHAI, SANGENHAI } from "../../core/constants";
import type { SanmaRuleId } from "../../rules/sanma";
import { calculateJantouFu } from "../shared/jantou-fu";
import {
  resolveRenfonpaiAs4Fu,
  tableHais,
  tableJikaze,
} from "../shared/sanma-table";
import { defaultIdGenerator, type IdGenerator } from "../../core/id";

/**
 * 雀頭の符計算問題を生成する
 * 雀頭符問題ジェネレータ
 *
 * 正解: 役牌（三元牌・場風・自風）の雀頭 → 2符
 *       （連風牌は renfonpaiAs4Fu=true のとき4符、既定2符）
 * 不正解: オタ風・数牌の雀頭 → 0符
 *
 * 三麻では自風が東・南・西だけになり、北は常にオタ風（0符）として不正解の
 * 候補に入る。
 *
 * @param options.renfonpaiAs4Fu - 連風牌の雀頭を4符として扱うか（既定 false=2符）。
 *   三麻では読まない（三麻のルールが決める）
 * @param options.sanma - 三麻で出題するときのルールの名前（既定: 四麻）
 * @param options.idGen - 問題 ID の採番（既定 crypto.randomUUID）
 * @param options.rng - 乱数供給源（既定 Math.random）
 */
export function generateJantouFuQuestion(
  options: {
    readonly renfonpaiAs4Fu?: boolean;
    readonly sanma?: SanmaRuleId;
    readonly idGen?: IdGenerator;
    readonly rng?: RandomSource;
  } = {},
): JantouFuQuestion {
  const {
    renfonpaiAs4Fu = false,
    sanma,
    idGen = defaultIdGenerator,
    rng = defaultRandomSource,
  } = options;
  const bakaze = randomChoice(BAKAZE_OPTIONS, rng);
  const jikaze = randomChoice(tableJikaze(sanma), rng);

  // 符の値は calculateJantouFu（雀頭符ルールの唯一の定義）から引く。
  // このジェネレータが持つのは候補の列挙だけ。
  const renfonpaiIs4Fu = resolveRenfonpaiAs4Fu(renfonpaiAs4Fu, sanma);
  const fuOf = (hai: HaiKindId): number =>
    calculateJantouFu(hai, bakaze, jikaze, renfonpaiIs4Fu);

  // 正解候補（2符 or 連風牌で4符）。連風牌のときは場風＝自風なので1枚だけ。
  const correctCandidates: readonly HaiKindId[] = [
    ...SANGENHAI,
    ...(bakaze === jikaze ? [bakaze] : [bakaze, jikaze]),
  ];

  const correct = randomChoice(correctCandidates, rng);

  // 不正解候補（0符）: オタ風と数牌
  const incorrectCandidates: HaiKindId[] = KAZEHAI.filter(
    (kaze) => kaze !== bakaze && kaze !== jikaze,
  );
  const numberTiles = tableHais(sanma).filter((hai) => hai <= HaiKind.SouZu9);
  incorrectCandidates.push(...shuffle(numberTiles, rng).slice(0, 10));

  const selectedIncorrect = shuffle(incorrectCandidates, rng).slice(0, 3);

  const choices = shuffle(
    [
      { hai: correct, isCorrect: true, fu: fuOf(correct) },
      ...selectedIncorrect.map((hai) => ({
        hai,
        isCorrect: false,
        fu: fuOf(hai),
      })),
    ],
    rng,
  );

  return {
    id: idGen(),
    context: { bakaze, jikaze },
    choices,
  };
}
