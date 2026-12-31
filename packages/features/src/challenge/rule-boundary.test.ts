import {
  HaiKind,
  SANMA_RULES,
  SANMA_RULE_IDS,
  buildScoreQuestion,
  generateJantouFuQuestion,
  generateMachiFuQuestion,
  generateMentsuFuQuestion,
  generateMentsuJantouFuQuestion,
  generateTotalFuQuestionInRange,
  generateValidScoreQuestion,
  generateYakuHanQuestion,
  generateYakuQuestionInRange,
  mulberry32,
  parseHais,
  toSanmaRuleConfig,
  toYakumanRuleConfig,
  DEFAULT_RULE_SETTINGS,
  type QuestionGeneratorOptions,
  type RandomSource,
  type RuleConfig,
  type SanmaRuleId,
  type SanmaScene,
  type ScoreQuestion,
} from "@mahjong-scoring/core";
import { describe, expect, it } from "vitest";

import { buildDemoTehai } from "../board/demo-tehai";
import { hanCountGenerateOptions } from "../practice/han-count/generate-options";
import { toHanCountAnswer } from "../practice/han-count/han-options";
import {
  manganScoreCalculationGenerateOptions,
  scoreCalculationGenerateOptions,
} from "../practice/score-calculation/generate-options";

import { ruleBoundaryExclusions } from "./rule-boundary";

describe("ruleBoundaryExclusions", () => {
  it("チャレンジ（記録あり）では境界の手を両方落とす", () => {
    expect(ruleBoundaryExclusions(false)).toEqual({
      excludeKiriageBoundary: true,
      excludeYakumanRuleBoundary: true,
    });
  });

  it("トレーニングでは設定どおりに出題する（境界の手も出す）", () => {
    expect(ruleBoundaryExclusions(true)).toEqual({
      excludeKiriageBoundary: false,
      excludeYakumanRuleBoundary: false,
    });
  });

  it.each(SANMA_RULE_IDS)(
    "三麻（%s）のチャレンジは役満の境界だけを落とし、トレーニングは落とさない",
    (rule) => {
      expect(ruleBoundaryExclusions(false, rule)).toEqual({
        excludeKiriageBoundary: false,
        excludeYakumanRuleBoundary: true,
      });
      expect(ruleBoundaryExclusions(true, rule)).toEqual({
        excludeKiriageBoundary: false,
        excludeYakumanRuleBoundary: false,
      });
    },
  );
});

/**
 * 出題の列に使う seed。ルールで正解が割れる手はまれ（1500 問に 1〜3 問）なので、
 * それを含むと分かっている範囲に絞る。生成器を変えて範囲から外れたら、下の
 * 「トレーニングでは割れる」の検査が落ちるので、含む範囲を探し直す
 */
const SEEDS = Array.from({ length: 200 }, (_, index) => 601 + index);

const YONMA_RULES = {
  renfonpaiAs4Fu: false,
  kiriageMangan: true,
  yakumanRules: toYakumanRuleConfig(DEFAULT_RULE_SETTINGS),
};

/** seed を固定した出題の列。どのルールでも同じ乱数の列から作る */
function questionsOf(
  options: QuestionGeneratorOptions,
): readonly (ScoreQuestion | undefined)[] {
  return SEEDS.map((seed) =>
    generateValidScoreQuestion({ ...options, rng: mulberry32(seed) }),
  );
}

/** ルールの名前と設定を除いた、利用者に見える出題と正解 */
function visibleQuestion(question: ScoreQuestion | undefined) {
  if (question === undefined) return undefined;
  const { ruleConfig: _ruleConfig, sanma, ...rest } = question;
  return { ...rest, nukiPeiCount: sanma?.nukiPeiCount };
}

const idGen = () => "id";

/** 盤面の文脈から、三麻のルールの名前と設定を除く（利用者に見える出題だけを比べる） */
function withoutRule<
  T extends { readonly context: { readonly sanma?: SanmaScene } },
>(question: T | undefined) {
  if (question === undefined) return undefined;
  const {
    sanma,
    ruleConfig: _ruleConfig,
    ...context
  }: {
    readonly sanma?: SanmaScene;
    readonly ruleConfig?: RuleConfig;
  } = question.context;
  return {
    ...question,
    context: { ...context, nukiPeiCount: sanma?.nukiPeiCount },
  };
}

/** 三麻の土俵が練習ごとに 1 つで足りる条件: どのルールでも同じ問題・同じ正解になる */
describe("三麻のチャレンジの出題は、三麻のルールで変わらない", () => {
  const cases: readonly {
    readonly name: string;
    readonly optionsOf: (
      rule: SanmaRuleId,
      isTraining: boolean,
    ) => QuestionGeneratorOptions;
  }[] = [
    {
      name: "点数即答",
      optionsOf: (rule, isTraining) =>
        scoreCalculationGenerateOptions(YONMA_RULES, isTraining, rule),
    },
    {
      name: "満貫以上の点数計算",
      optionsOf: (rule, isTraining) =>
        manganScoreCalculationGenerateOptions(
          YONMA_RULES.yakumanRules,
          isTraining,
          rule,
        ),
    },
  ];

  it.each(cases)("$name", ({ optionsOf }) => {
    const [base, ...others] = SANMA_RULE_IDS.map((rule) =>
      questionsOf(optionsOf(rule, false)).map(visibleQuestion),
    );
    expect(base?.every((question) => question !== undefined)).toBe(true);
    for (const other of others) expect(other).toEqual(base);
  });

  it.each(cases)(
    "$name は、手を落とさないトレーニングでは同じ列の正解が割れる",
    ({ optionsOf }) => {
      const [base, ...others] = SANMA_RULE_IDS.map((rule) =>
        questionsOf(optionsOf(rule, true)).map((question) => question?.answer),
      );
      for (const other of others) expect(other).not.toEqual(base);
    },
  );

  it("翻数即答は、ルールが違っても正解の区分が同じ", () => {
    const [base, ...others] = SANMA_RULE_IDS.map((rule) =>
      questionsOf(hanCountGenerateOptions(rule) ?? {}).map(
        (question) => question && toHanCountAnswer(question.answer.han),
      ),
    );
    expect(base?.every((answer) => answer !== undefined)).toBe(true);
    for (const other of others) expect(other).toEqual(base);
  });

  // 符・役の練習はルールの設定に分岐が無く、落とす手も無い
  const fuYakuCases: readonly {
    readonly name: string;
    readonly generate: (rule: SanmaRuleId, rng: RandomSource) => unknown;
  }[] = [
    {
      name: "雀頭の符",
      generate: (sanma, rng) => generateJantouFuQuestion({ sanma, rng, idGen }),
    },
    {
      name: "待ちの符",
      generate: (sanma, rng) => generateMachiFuQuestion(idGen, rng, sanma),
    },
    {
      name: "面子の符",
      generate: (sanma, rng) => generateMentsuFuQuestion(idGen, rng, sanma),
    },
    {
      name: "面子と雀頭の符",
      generate: (sanma, rng) =>
        withoutRule(generateMentsuJantouFuQuestion({ sanma, rng, idGen })),
    },
    {
      name: "手牌の合計符",
      generate: (sanma, rng) =>
        withoutRule(
          generateTotalFuQuestionInRange("all", { sanma, rng, idGen }),
        ),
    },
    {
      name: "役の選択",
      generate: (sanma, rng) =>
        withoutRule(generateYakuQuestionInRange("all", idGen, rng, sanma)),
    },
    {
      name: "役の翻数",
      generate: (sanma, rng) => generateYakuHanQuestion("all", [], rng, sanma),
    },
  ];

  it.each(fuYakuCases)("$name", ({ generate }) => {
    const [base, ...others] = SANMA_RULE_IDS.map((rule) =>
      SEEDS.map((seed) => generate(rule, mulberry32(seed))),
    );
    expect(base?.some((question) => question !== undefined)).toBe(true);
    for (const other of others) expect(other).toEqual(base);
  });

  it("割れる手（四暗刻単騎）は実在し、翻数即答の区分では割れない", () => {
    const tehai = buildDemoTehai(parseHais("111333p55577799s"));
    const answers = SANMA_RULE_IDS.map((rule) => {
      const built = buildScoreQuestion({
        tehai,
        agariHai: HaiKind.SouZu9,
        isTsumo: false,
        jikaze: HaiKind.Nan,
        bakaze: HaiKind.Ton,
        doraMarkers: [HaiKind.Haku],
        ruleConfig: toSanmaRuleConfig(SANMA_RULES[rule]),
        sanma: { rule, nukiPeiCount: 0 },
      });
      if (built.isErr()) throw new Error(built.error);
      return built.value.answer;
    });
    expect(new Set(answers.map((a) => a.yakumanMultiplier)).size).toBe(2);
    expect(new Set(answers.map((a) => toHanCountAnswer(a.han)))).toEqual(
      new Set([13]),
    );
  });
});
