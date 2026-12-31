import { describe, expect, it } from "vitest";
import { MentsuType, detectYaku, isMenzen } from "@pai-forge/riichi-mahjong";
import { compareNumbers } from "../core/compare";
import { listTehaiHais } from "../core/hai-count";
import { mulberry32, type RandomSource } from "../core/random";
import { YAKU_OPTIONS } from "../core/yaku-names";
import {
  SANMA_JIKAZE,
  SANMA_RULE_IDS,
  SANMA_RULES,
  toSanmaRuleConfig,
} from "../rules/sanma";
import { filterYakuForTable } from "../rules/sanma-yaku";
import { expectSanmaFuro, expectSanmaHais } from "../test/sanma";
import {
  expectAgariHaiNotKantsuKind,
  expectHaiUsageWithinLimit,
} from "../test/tile-usage";
import {
  generateYakuQuestion,
  generateYakuQuestionInRange,
  toYakuAnswerNames,
} from "./yaku/generator";
import { YAKU_RANGES, isYakuQuestionInRange } from "./yaku/range";
import {
  YAKU_HAN_ENTRIES,
  YAKU_HAN_RANGES,
  canPromptNaki,
  getYakuHanEntries,
} from "./yaku-han/constants";
import { generateYakuHanQuestion } from "./yaku-han/generator";
import type { YakuHanQuestion } from "./yaku-han/types";

/**
 * 役の練習の、三麻の出題
 *
 * 卓に無い牌・いない家・できない鳴きと、三麻で成立しない役が出ないことを、
 * seed を振って確かめる。成立しない役の一覧の根拠は `rules/sanma-yaku.test.ts`。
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

describe.each(SANMA_RULE_IDS)("三麻の役の選択の出題（%s）", (sanma) => {
  const questions = questionsOf((rng) =>
    generateYakuQuestion(idGen, rng, sanma),
  );

  it("四麻（約 48%）より低くない割合で問題を作れる", () => {
    expect(questions.length / SEED_COUNT).toBeGreaterThan(0.5);
  });

  it("盤面が三麻だと名乗るための局面を持つ（抜いた北は 0 枚）", () => {
    for (const { context } of questions) {
      expect(context.sanma).toEqual({ rule: sanma, nukiPeiCount: 0 });
    }
  });

  it("手牌にも和了牌にも表示牌にも二萬〜八萬が出ず、同じ牌は 4 枚まで", () => {
    for (const { tehai, context } of questions) {
      const visible = [
        ...listTehaiHais(tehai),
        ...context.doraMarkers,
        ...(context.uraDoraMarkers ?? []),
      ];
      expectSanmaHais([...visible, context.agariHai]);
      expectHaiUsageWithinLimit(visible, "手牌と表示牌");
    }
    expectAgariHaiNotKantsuKind(questions);
  });

  it("裏ドラ表示牌を持つ手（リーチ）も確かめている", () => {
    expect(
      questions.some(({ context }) => context.uraDoraMarkers !== undefined),
    ).toBe(true);
  });

  it("チーと対面からの鳴きが無く、順子はすべて手の内にある", () => {
    const exposed = questions.flatMap(({ tehai }) => tehai.exposed);
    expectSanmaFuro(exposed);
    expect(exposed.some(({ type }) => type === MentsuType.Shuntsu)).toBe(false);
    // 鳴いた手も出る（副露をまるごと落としていない）
    expect(questions.some(({ tehai }) => !isMenzen(tehai))).toBe(true);
  });

  it("自風は東・南・西", () => {
    expect(
      [...new Set(questions.map((q) => q.context.jikaze))].sort(compareNumbers),
    ).toEqual(SANMA_JIKAZE);
  });

  it("正解の役は三麻の選択肢に収まる（三色同順・役牌 北が無い）", () => {
    const choices = filterYakuForTable(YAKU_OPTIONS, sanma);
    const answers = new Set(questions.flatMap((q) => q.correctYakuNames));
    expect([...answers].filter((name) => !choices.includes(name))).toEqual([]);
  });

  it("正解は三麻のルールで判定した役と一致する", () => {
    for (const { tehai, context, correctYakuNames } of questions) {
      const yakuResult = detectYaku(tehai, {
        agariHai: context.agariHai,
        bakaze: context.bakaze,
        jikaze: context.jikaze,
        isTsumo: context.isTsumo,
        ruleConfig: toSanmaRuleConfig(SANMA_RULES[sanma]),
      });
      expect(toYakuAnswerNames(yakuResult, context)).toEqual(correctYakuNames);
    }
  });

  it.each(YAKU_RANGES)("範囲 %s でも失敗せずに問題を作れる", (range) => {
    const inRange = questionsOf(
      (rng) => generateYakuQuestionInRange(range, idGen, rng, sanma),
      500,
    );
    expect(inRange).toHaveLength(500);
    for (const { tehai, correctYakuNames } of inRange) {
      expect(isYakuQuestionInRange(correctYakuNames, range)).toBe(true);
      expectSanmaHais(listTehaiHais(tehai));
    }
  });
});

describe.each(SANMA_RULE_IDS)("三麻の役の翻数の出題（%s）", (sanma) => {
  it.each(YAKU_HAN_RANGES)(
    "範囲 %s は、四麻の一覧から三色同順だけを除いた役を一巡で出し切る",
    (range) => {
      const entries = getYakuHanEntries(range).filter(
        ({ name }) => name !== "三色同順",
      );
      expect(getYakuHanEntries(range, sanma)).toEqual(entries);

      const expected = entries.flatMap((entry) => [
        `${entry.name}/門前/${entry.menzenHan}`,
        ...(canPromptNaki(entry)
          ? [`${entry.name}/鳴き/${entry.nakiHan}`]
          : []),
      ]);
      for (let seed = 1; seed <= 100; seed++) {
        const rng = mulberry32(seed);
        const asked: YakuHanQuestion[] = [];
        for (let i = 0; i < expected.length; i++) {
          asked.push(generateYakuHanQuestion(range, asked, rng, sanma));
        }
        expect(
          asked
            .map(
              ({ yakuName, isMenzen: menzen, correctHan }) =>
                `${yakuName}/${menzen ? "門前" : "鳴き"}/${correctHan}`,
            )
            .sort(),
        ).toEqual([...expected].sort());
      }
    },
  );

  it("四麻で出した三色同順が履歴にあっても、三麻の一巡に数えない", () => {
    const [sanshoku] = getYakuHanEntries("kuisagari").filter(
      ({ name }) => name === "三色同順",
    );
    const asked: YakuHanQuestion[] = [
      {
        yakuName: sanshoku.name,
        isMenzen: true,
        correctHan: sanshoku.menzenHan,
      },
    ];
    const rng = mulberry32(1);
    for (let i = 0; i < 100; i++) {
      asked.push(generateYakuHanQuestion("kuisagari", asked, rng, sanma));
    }
    expect(asked.slice(1).some((q) => q.yakuName === "三色同順")).toBe(false);
  });

  it("どの範囲でも答えの翻数が 1 つに絞れない", () => {
    for (const range of YAKU_HAN_RANGES) {
      const hans = getYakuHanEntries(range, sanma).map((e) => e.menzenHan);
      expect(new Set(hans).size).toBeGreaterThan(1);
    }
  });
});

describe("四麻の役の翻数", () => {
  it("範囲 all は役の一覧をそのまま返す", () => {
    expect(getYakuHanEntries("all")).toBe(YAKU_HAN_ENTRIES);
  });
});
