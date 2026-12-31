import { describe, expect, it } from "vitest";
import {
  FuroType,
  HaiKind,
  MentsuType,
  Tacha,
  isYaochu,
  type CompletedMentsu,
  type HaiKindId,
} from "@pai-forge/riichi-mahjong";
import { compareNumbers } from "../core/compare";
import { listTehaiHais } from "../core/hai-count";
import { mulberry32, type RandomSource } from "../core/random";
import { calculateMentsuFu } from "../core/score-table-math";
import {
  SANMA_JIKAZE,
  SANMA_RULE_IDS,
  SANMA_RULES,
  toSanmaRuleConfig,
} from "../rules/sanma";
import {
  expectSanmaFuro,
  expectSanmaHais,
  isManzuChunchan,
} from "../test/sanma";
import {
  expectAgariHaiNotKantsuKind,
  expectHaiUsageWithinLimit,
} from "../test/tile-usage";
import { generateJantouFuQuestion } from "./jantou-fu/generator";
import { generateMachiFuQuestion } from "./machi-fu/generator";
import { generateMentsuFuQuestion } from "./mentsu-fu/generator";
import { generateMentsuJantouFuQuestion } from "./mentsu-jantou-fu/generator";
import { tableHais } from "./shared/sanma-table";
import {
  calculateTotalFu,
  generateTotalFuQuestion,
  generateTotalFuQuestionInRange,
} from "./total-fu/generator";
import { totalFuChoices } from "./total-fu/range";

/**
 * 符の練習の、三麻の出題
 *
 * 卓に無い牌（二萬〜八萬）・いない家（北家と対面）・できない鳴き（チー）が
 * 出ないことと、符が三麻のルールで決まることを、生成器ごとに seed を振って
 * 確かめる。端末の設定（連風牌 2 符）は、わざと三麻のルールと違う値を渡す。
 */

const SEED_COUNT = 3000;
const idGen = () => "id";

/** seed ごとに 1 問ずつ作る（生成に失敗した seed は除く） */
function questionsOf<T>(
  generate: (rng: RandomSource) => T | undefined,
  seedCount = SEED_COUNT,
): readonly T[] {
  return Array.from({ length: seedCount }, (_, index) =>
    generate(mulberry32(index + 1)),
  ).filter((question) => question !== undefined);
}

/** 値の種類を昇順に並べる */
const distinct = (values: readonly number[]) =>
  [...new Set(values)].sort(compareNumbers);

const isManzu = (hai: HaiKindId) => hai <= HaiKind.ManZu9;
const NUMBER_TILES = tableHais("tenhou").filter((hai) => hai <= HaiKind.SouZu9);

/** 鳴いた面子の鳴き元 */
const furoSources = (mentsuList: readonly CompletedMentsu[]) =>
  distinct(mentsuList.flatMap(({ furo }) => (furo ? [furo.from] : [])));

describe.each(SANMA_RULE_IDS)("三麻の符の出題（%s）", (sanma) => {
  describe("雀頭の符", () => {
    const questions = questionsOf((rng) =>
      generateJantouFuQuestion({ sanma, renfonpaiAs4Fu: false, rng, idGen }),
    );

    it("選択肢に二萬〜八萬が出ず、一萬・九萬と筒子・索子はすべて出る", () => {
      const hais = questions.flatMap((q) => q.choices.map(({ hai }) => hai));
      expectSanmaHais(hais);
      expect(distinct(hais.filter((hai) => hai <= HaiKind.SouZu9))).toEqual(
        NUMBER_TILES,
      );
    });

    it("自風は東・南・西で、北は正解にならず 0 符の不正解として出る", () => {
      expect(distinct(questions.map((q) => q.context.jikaze))).toEqual(
        SANMA_JIKAZE,
      );
      const pei = questions
        .flatMap((q) => q.choices)
        .filter(({ hai }) => hai === HaiKind.Pei);
      expect(pei.length).toBeGreaterThan(0);
      expect(pei.filter(({ isCorrect, fu }) => isCorrect || fu !== 0)).toEqual(
        [],
      );
    });

    it("連風牌は端末の設定（2符）によらず 4 符、ほかの役牌は 2 符", () => {
      const corrects = questions.flatMap(({ context, choices }) =>
        choices
          .filter(({ isCorrect }) => isCorrect)
          .map(({ hai, fu }) => ({
            isRenfonpai: hai === context.bakaze && hai === context.jikaze,
            fu,
          })),
      );
      expect(corrects).toHaveLength(questions.length);
      const fuOf = (isRenfonpai: boolean) =>
        distinct(
          corrects
            .filter((correct) => correct.isRenfonpai === isRenfonpai)
            .map(({ fu }) => fu),
        );
      expect(fuOf(true)).toEqual([4]);
      expect(fuOf(false)).toEqual([2]);
    });

    it("選択肢は重複の無い 4 つ", () => {
      for (const { choices } of questions) {
        expect(new Set(choices.map(({ hai }) => hai)).size).toBe(4);
      }
    });
  });

  describe("待ちの符", () => {
    const questions = questionsOf((rng) =>
      generateMachiFuQuestion(idGen, rng, sanma),
    );
    /** 塔子（両面・辺張・嵌張）は 2 枚、単騎は 1 枚、双碰は 4 枚 */
    const ofTileCount = (count: number) =>
      questions.filter(({ tiles }) => tiles.length === count);

    it("待ちの形にも和了牌にも二萬〜八萬が出ない", () => {
      expectSanmaHais(questions.flatMap((q) => [...q.tiles, q.agariHai]));
    });

    it("塔子は筒子・索子だけで、一萬・九萬は単騎と双碰に出る", () => {
      const taatsu = ofTileCount(2).flatMap((q) => [...q.tiles, q.agariHai]);
      expect(taatsu.some(isManzu)).toBe(false);
      expect(distinct(taatsu)).toEqual(
        NUMBER_TILES.filter((hai) => !isManzu(hai)),
      );
      for (const count of [1, 4]) {
        expect(
          distinct(ofTileCount(count).flatMap(({ tiles }) => tiles)),
        ).toEqual(tableHais(sanma));
      }
    });

    it("5 つの待ちが四麻と同じく等確率で出る（塔子 3 : 単騎 1 : 双碰 1）", () => {
      const rate = (count: number) =>
        ofTileCount(count).length / questions.length;
      expect(rate(2)).toBeCloseTo(0.6, 1);
      expect(rate(1)).toBeCloseTo(0.2, 1);
      expect(rate(4)).toBeCloseTo(0.2, 1);
    });

    it("双碰は違う牌の対子 2 つ", () => {
      for (const { tiles } of ofTileCount(4)) {
        expect(tiles[0]).not.toBe(tiles[2]);
      }
    });
  });

  describe("面子の符", () => {
    const questions = questionsOf((rng) =>
      generateMentsuFuQuestion(idGen, rng, sanma),
    );
    const mentsuList = questions.map(({ mentsu }) => mentsu);

    it("二萬〜八萬・チー・対面からの鳴きが出ない", () => {
      expectSanmaHais(mentsuList.flatMap(({ hais }) => hais));
      expectSanmaFuro(mentsuList);
    });

    it("順子は暗順子だけで、鳴くのは上家か下家から", () => {
      const shuntsu = mentsuList.filter(
        ({ type }) => type === MentsuType.Shuntsu,
      );
      expect(shuntsu.length).toBeGreaterThan(0);
      expect(shuntsu.some(({ furo }) => furo !== undefined)).toBe(false);
      expect(furoSources(mentsuList)).toEqual(
        distinct([Tacha.Kamicha, Tacha.Shimocha]),
      );
    });

    it("種別の割合は四麻と同じ（順子 2 : 刻子 5 : 槓子 3）", () => {
      const rate = (type: string) =>
        mentsuList.filter((mentsu) => mentsu.type === type).length /
        mentsuList.length;
      expect(rate(MentsuType.Shuntsu)).toBeCloseTo(0.2, 1);
      expect(rate(MentsuType.Koutsu)).toBeCloseTo(0.5, 1);
      expect(rate(MentsuType.Kantsu)).toBeCloseTo(0.3, 1);
    });

    it("刻子・槓子には三麻の 27 種がすべて出て、符は面子の符の表どおり", () => {
      const sameTile = questions.filter(
        ({ mentsu }) => mentsu.type !== MentsuType.Shuntsu,
      );
      expect(distinct(sameTile.map(({ mentsu }) => mentsu.hais[0]))).toEqual(
        tableHais(sanma),
      );
      for (const { mentsu, answer } of sameTile) {
        expect(answer).toBe(
          calculateMentsuFu({
            isKantsu: mentsu.type === MentsuType.Kantsu,
            isOpen: mentsu.furo !== undefined,
            isYaochu: isYaochu(mentsu.hais[0]),
          }),
        );
      }
    });
  });

  describe("面子と雀頭の符", () => {
    const questions = questionsOf((rng) =>
      generateMentsuJantouFuQuestion({
        sanma,
        renfonpaiAs4Fu: false,
        rng,
        idGen,
      }),
    );

    it("失敗せずに問題を作れる", () => {
      expect(questions).toHaveLength(SEED_COUNT);
    });

    it("盤面が三麻だと名乗るための局面を持つ（抜いた北は 0 枚）", () => {
      for (const { context } of questions) {
        expect(context.sanma).toEqual({ rule: sanma, nukiPeiCount: 0 });
      }
    });

    it("二萬〜八萬・チー・対面からの鳴き・5 枚目の牌が出ない", () => {
      for (const { tehai, context, items } of questions) {
        const hais = listTehaiHais(tehai);
        expectSanmaHais([
          ...hais,
          context.agariHai,
          ...items.flatMap(({ tiles }) => tiles),
        ]);
        expectSanmaFuro(tehai.exposed);
        expectHaiUsageWithinLimit(hais, "手牌");
      }
      expectAgariHaiNotKantsuKind(questions);
    });

    it("自風は東・南・西で、北の雀頭は 0 符", () => {
      expect(distinct(questions.map((q) => q.context.jikaze))).toEqual(
        SANMA_JIKAZE,
      );
      const peiFu = questions
        .flatMap(({ items }) => items)
        .filter(
          ({ type, tiles }) => type === "Pair" && tiles[0] === HaiKind.Pei,
        )
        .map(({ fu }) => fu);
      expect(distinct(peiFu)).toEqual([0]);
    });

    it("連風牌の雀頭は端末の設定（2符）によらず 4 符", () => {
      const renfonpaiFu = questions.flatMap(({ context, items }) =>
        context.bakaze === context.jikaze
          ? items
              .filter(
                ({ type, tiles }) =>
                  type === "Pair" && tiles[0] === context.bakaze,
              )
              .map(({ fu }) => fu)
          : [],
      );
      expect(distinct(renfonpaiFu)).toEqual([4]);
    });
  });

  describe("合計符", () => {
    const questions = questionsOf((rng) =>
      generateTotalFuQuestion({ sanma, renfonpaiAs4Fu: false, rng, idGen }),
    );

    it("四麻（約 48%）より低くない割合で問題を作れる", () => {
      expect(questions.length / SEED_COUNT).toBeGreaterThan(0.5);
    });

    it("盤面が三麻だと名乗るための局面を持つ（抜いた北は 0 枚）", () => {
      for (const { context } of questions) {
        expect(context.sanma).toEqual({ rule: sanma, nukiPeiCount: 0 });
      }
    });

    it("二萬〜八萬・チー・対面からの鳴き・5 枚目の牌が出ない", () => {
      for (const { tehai, context } of questions) {
        const hais = listTehaiHais(tehai);
        expectSanmaHais([...hais, context.agariHai]);
        expectSanmaFuro(tehai.exposed);
        expectHaiUsageWithinLimit(hais, "手牌");
      }
      expectAgariHaiNotKantsuKind(questions);
    });

    it("ポン・槓で鳴いた手も、七対子の手も出る", () => {
      const furoTypes = new Set(
        questions.flatMap(({ tehai }) =>
          tehai.exposed.map(({ furo }) => furo?.type),
        ),
      );
      expect(furoTypes).toContain(FuroType.Pon);
      expect(furoTypes).toContain(FuroType.Daiminkan);
      expect(questions.some(({ answer }) => answer === 25)).toBe(true);
    });

    it("自風は東・南・西", () => {
      expect(distinct(questions.map((q) => q.context.jikaze))).toEqual(
        SANMA_JIKAZE,
      );
    });

    it("採点のルール設定は三麻のルールから作り、正解も連風牌 4 符で数える", () => {
      const jantouFu: number[] = [];
      for (const { tehai, context, answer, fuDetails } of questions) {
        expect(context.ruleConfig).toEqual(
          toSanmaRuleConfig(SANMA_RULES[sanma]),
        );
        expect(calculateTotalFu(tehai, context, true)).toBe(answer);
        jantouFu.push(
          ...fuDetails
            .filter(({ reason }) => reason === "雀頭(場風・自風)")
            .map(({ fu }) => fu),
        );
      }
      expect(distinct(jantouFu)).toEqual([4]);
    });

    it("excludeRenfonpai なら場風と自風が違い、北も出ない", () => {
      const kaze = questionsOf((rng) =>
        generateTotalFuQuestion({ sanma, excludeRenfonpai: true, rng, idGen }),
      ).map(({ context }) => context);
      expect(kaze.some(({ bakaze, jikaze }) => bakaze === jikaze)).toBe(false);
      expect(distinct(kaze.map(({ jikaze }) => jikaze))).toEqual(SANMA_JIKAZE);
    });

    it.each(["up-to-40", "up-to-60", "all"] as const)(
      "範囲 %s でも失敗せず、正解が選択肢に収まる",
      (range) => {
        const inRange = questionsOf(
          (rng) => generateTotalFuQuestionInRange(range, { sanma, rng, idGen }),
          500,
        );
        expect(inRange).toHaveLength(500);
        const choices = totalFuChoices(range);
        expect(
          inRange.filter(({ answer }) => !choices.includes(answer)),
        ).toEqual([]);
        expectSanmaHais(inRange.flatMap(({ tehai }) => listTehaiHais(tehai)));
      },
    );
  });
});

describe("三麻の検証ヘルパー", () => {
  it("四麻の出題では二萬〜八萬とチーを見つける（検証が素通りしていない）", () => {
    const mentsuList = questionsOf((rng) =>
      generateMentsuFuQuestion(idGen, rng),
    ).map(({ mentsu }) => mentsu);
    expect(mentsuList.flatMap(({ hais }) => hais).some(isManzuChunchan)).toBe(
      true,
    );
    expect(() => expectSanmaFuro(mentsuList)).toThrow();
  });
});
