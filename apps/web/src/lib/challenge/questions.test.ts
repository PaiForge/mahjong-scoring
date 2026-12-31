import { describe, it, expect } from "vitest";
import {
  HaiKind,
  SANMA_RULE_IDS,
  isYakuQuestionInRange,
  type HaiKindId,
  type SanmaRuleId,
  type ScoreQuestion,
} from "@mahjong-scoring/core";
import { HAN_COUNT_OPTIONS } from "@mahjong-scoring/features/practice/han-count/han-options";
import { paymentToScoreTableAnswer } from "@mahjong-scoring/features/results/payment-adapter";
import {
  askedChallengeQuestions,
  generateChallengeQuestion,
  gradeChallengeAnswer,
  publicChallengeQuestion,
} from "./questions";
import {
  PRACTICE_MENU_TYPES,
  practiceMenuByType,
} from "@mahjong-scoring/features/practice-menu-types";
import type {
  ChallengeConditions,
  ChallengeQuestion,
} from "@mahjong-scoring/features/challenge/types";

// 全メニューの生成・JSON往復・正解隠蔽を同じ境界で検証する。
describe("server questions", () => {
  it.each(PRACTICE_MENU_TYPES.map(practiceMenuByType))(
    "$menuType の正解を回答前に返さない",
    (menu) => {
      const question = generateChallengeQuestion({
        menuType: menu.menuType,
        variant: menu.variants[0],
        settings: { renfonpaiAs4Fu: false },
      });
      expect(question).toBeDefined();
      if (!question) return;
      const publicQuestion = publicChallengeQuestion(question, menu.menuType);
      if ("choices" in publicQuestion)
        expect(
          publicQuestion.choices.every(
            (choice) => !choice.isCorrect && choice.fu === 0,
          ),
        ).toBe(true);
      if ("items" in publicQuestion)
        expect(publicQuestion.items.every((item) => item.fu === 0)).toBe(true);
      if ("correctHan" in publicQuestion)
        expect(publicQuestion.correctHan).toBe(0);
      if ("correctYakuNames" in publicQuestion)
        expect(publicQuestion.correctYakuNames).toEqual([]);
      if ("correctAnswer" in publicQuestion)
        expect(publicQuestion.correctAnswer).toEqual({ type: "ron", score: 0 });
      if (
        "answer" in publicQuestion &&
        typeof publicQuestion.answer === "object"
      ) {
        expect(publicQuestion.answer).toEqual({
          han: 0,
          fu: 20,
          scoreLevel: "Normal",
          yakumanMultiplier: 0,
          payment: { type: "ron", amount: 0 },
        });
        expect(publicQuestion.fuDetails).toEqual([]);
        if (menu.menuType !== "mangan_score_calculation")
          expect(publicQuestion.yakuDetails).toEqual([]);
      }
      expect(
        gradeChallengeAnswer(menu.menuType, question, {
          score: 1000,
          correct: true,
        }),
      ).toBe(false);
    },
  );
  it("サーバーに保持した答えで選択値を採点する", () => {
    const question = { id: "q", tiles: [], agariHai: 0, answer: 2 } as const;
    expect(gradeChallengeAnswer("machi_fu", question, 2)).toBe(true);
    expect(gradeChallengeAnswer("machi_fu", question, 0)).toBe(false);
    expect(gradeChallengeAnswer("machi_fu", question, "2")).toBe(false);
  });
  it("役の重複送信で不足する役を補えない", () => {
    const question = generateChallengeQuestion({
      menuType: "yaku",
      variant: "all",
      settings: { renfonpaiAs4Fu: false },
    });
    expect(question && "correctYakuNames" in question).toBe(true);
    if (!question || !("correctYakuNames" in question)) return;
    expect(
      gradeChallengeAnswer("yaku", question, question.correctYakuNames),
    ).toBe(true);
    expect(
      gradeChallengeAnswer("yaku", question, [
        ...question.correctYakuNames,
        question.correctYakuNames[0],
      ]),
    ).toBe(false);
  });
});

describe("generateChallengeQuestion の役の選択", () => {
  it.each([
    ["one_han", "one-han"],
    ["two_han_plus", "two-han-plus"],
  ] as const)(
    "バリアント %s の出題範囲に収まる問題を出す",
    (variant, range) => {
      for (let i = 0; i < 20; i++) {
        const question = generateChallengeQuestion({
          menuType: "yaku",
          variant,
          settings: { renfonpaiAs4Fu: false },
        });
        expect(question && "correctYakuNames" in question).toBe(true);
        if (!question || !("correctYakuNames" in question)) return;
        expect(isYakuQuestionInRange(question.correctYakuNames, range)).toBe(
          true,
        );
      }
    },
  );
});

describe("askedChallengeQuestions", () => {
  it("役翻数は履歴を積み、同じ問題を続けて出さない", () => {
    const conditions = {
      menuType: "yaku_han",
      variant: "kuisagari",
      settings: { renfonpaiAs4Fu: false },
    } as const;
    const first = generateChallengeQuestion(conditions);
    if (!first) throw new Error("出題できない");
    let state = {
      menuType: "yaku_han" as const,
      question: first,
      askedQuestions: undefined as readonly ChallengeQuestion[] | undefined,
    };
    // 食い下がり役 6 つ × 門前 / 鳴き = 12 問を一巡させる
    for (let i = 1; i < 12; i++) {
      const asked = askedChallengeQuestions(state);
      const next = generateChallengeQuestion(conditions, asked);
      if (!next) throw new Error("出題できない");
      state = { ...state, question: next, askedQuestions: asked };
    }
    const all = [...(state.askedQuestions ?? []), state.question];
    expect(new Set(all.map((q) => JSON.stringify(q))).size).toBe(12);
  });

  it("履歴を使わない練習は積まない", () => {
    const question = generateChallengeQuestion({
      menuType: "jantou_fu",
      variant: "default",
      settings: { renfonpaiAs4Fu: false },
    });
    if (!question) throw new Error("出題できない");
    expect(
      askedChallengeQuestions({ menuType: "jantou_fu", question }),
    ).toBeUndefined();
  });
});

/** 和了形の点数計算系の問題か（三麻の局面と点数の答えを持つ） */
function isScoreQuestion(
  question: ChallengeQuestion | undefined,
): question is ScoreQuestion {
  return (
    question !== undefined &&
    "yakuDetails" in question &&
    "answer" in question &&
    typeof question.answer === "object"
  );
}

function scoreQuestionOf(
  menuType: ChallengeConditions["menuType"],
  sanma?: SanmaRuleId,
): ScoreQuestion {
  const question = generateChallengeQuestion({
    menuType,
    variant: "default",
    settings: { renfonpaiAs4Fu: true },
    ...(sanma === undefined ? {} : { sanma }),
  });
  if (!isScoreQuestion(question)) throw new Error("出題できない");
  return question;
}

describe("三麻の出題と採点", () => {
  const MENUS = [
    "score_calculation",
    "mangan_score_calculation",
    "han_count",
  ] as const;

  it.each(
    MENUS.flatMap((menuType) =>
      SANMA_RULE_IDS.map((sanma) => [menuType, sanma] as const),
    ),
  )("%s は指定した三麻のルール（%s）で出題する", (menuType, sanma) => {
    for (let i = 0; i < 10; i++)
      expect(scoreQuestionOf(menuType, sanma).sanma?.rule).toBe(sanma);
  });

  it.each(MENUS)("%s は指定が無ければ四麻で出題する", (menuType) => {
    for (let i = 0; i < 10; i++)
      expect(scoreQuestionOf(menuType)).not.toHaveProperty("sanma");
  });

  it("満貫以上の点数計算は三麻でも満貫以上だけを出す", () => {
    for (let i = 0; i < 20; i++)
      expect(
        scoreQuestionOf("mangan_score_calculation", "tenhou").answer.scoreLevel,
      ).not.toBe("Normal");
  });

  it.each(["score_calculation", "mangan_score_calculation"] as const)(
    "%s は三麻の点数で採点する",
    (menuType) => {
      for (let i = 0; i < 20; i++) {
        const question = scoreQuestionOf(menuType, "mahjongSoul");
        const correct = paymentToScoreTableAnswer(question.answer.payment);
        expect(gradeChallengeAnswer(menuType, question, correct)).toBe(true);
      }
    },
  );

  it("回答前の問題は、点数の答えを伏せて三麻の局面を残す", () => {
    const question = scoreQuestionOf("score_calculation", "tenhou");
    const shown = publicChallengeQuestion(question, "score_calculation");
    expect(shown).toMatchObject({
      sanma: question.sanma,
      answer: { han: 0, payment: { type: "ron", amount: 0 } },
      yakuDetails: [],
      fuDetails: [],
    });
  });
});

/** 出題に出てくる牌（役の翻数は牌を出さない） */
function tilesOf(question: ChallengeQuestion): readonly HaiKindId[] {
  if ("choices" in question) return question.choices.map(({ hai }) => hai);
  if ("tiles" in question) return [...question.tiles, question.agariHai];
  if ("mentsu" in question) return question.mentsu.hais;
  if ("tehai" in question)
    return [
      ...question.tehai.closed,
      ...question.tehai.exposed.flatMap(({ hais }) => hais),
    ];
  return [];
}

describe("三麻の符と役の出題", () => {
  const MENUS = [
    "jantou_fu",
    "machi_fu",
    "mentsu_fu",
    "mentsu_jantou_fu",
    "total_fu",
    "yaku",
    "yaku_han",
  ] as const;
  const DRAWS = 60;

  const draw = (
    menuType: (typeof MENUS)[number],
    sanma?: SanmaRuleId,
  ): readonly ChallengeQuestion[] =>
    Array.from({ length: DRAWS }, () => {
      const question = generateChallengeQuestion({
        menuType,
        variant: practiceMenuByType(menuType).variants[0],
        settings: { renfonpaiAs4Fu: false },
        ...(sanma === undefined ? {} : { sanma }),
      });
      if (question === undefined) throw new Error("出題できない");
      return question;
    });

  it.each(
    MENUS.flatMap((menuType) =>
      SANMA_RULE_IDS.map((sanma) => [menuType, sanma] as const),
    ),
  )("%s（%s）は、三麻に無い牌・自風・役を出さない", (menuType, sanma) => {
    for (const question of draw(menuType, sanma)) {
      expect(
        tilesOf(question).filter(
          (hai) => hai > HaiKind.ManZu1 && hai < HaiKind.ManZu9,
        ),
      ).toEqual([]);
      if ("context" in question)
        expect(question.context.jikaze).not.toBe(HaiKind.Pei);
      if ("yakuName" in question)
        expect(["三色同順", "役牌 北"]).not.toContain(question.yakuName);
    }
  });

  it.each(["mentsu_jantou_fu", "total_fu", "yaku"] as const)(
    "%s は盤面の「三麻」に要る局面を持ち、回答前の問題にも残す",
    (menuType) => {
      const [question] = draw(menuType, "mahjongSoul");
      if (question === undefined) throw new Error("出題できない");
      expect(publicChallengeQuestion(question, menuType)).toMatchObject({
        context: { sanma: { rule: "mahjongSoul", nukiPeiCount: 0 } },
      });
    },
  );

  it.each(MENUS)("%s は指定が無ければ四麻で出題する", (menuType) => {
    const questions = draw(menuType);
    for (const question of questions)
      if ("context" in question)
        expect(question.context).not.toHaveProperty("sanma");
    // 60 問も引けば、三麻に無い牌（二萬〜八萬）が必ず出る（役の翻数は牌を出さない）
    expect(
      menuType === "yaku_han" ||
        questions
          .flatMap(tilesOf)
          .some((hai) => hai > HaiKind.ManZu1 && hai < HaiKind.ManZu9),
    ).toBe(true);
  });
});

describe("翻数即答の採点", () => {
  const base = scoreQuestionOf("han_count");
  const withHan = (han: number): ChallengeQuestion => ({
    ...base,
    answer: { ...base.answer, han },
  });

  // 選択肢は 5翻以上が区分（値はしきい値の翻数）。7翻の手は「跳満」が正解
  it.each([
    [4, 4],
    [5, 5],
    [7, 6],
    [9, 8],
    [10, 8],
    [12, 11],
    [16, 13],
    [26, 13],
  ])("%i翻の手は、選択肢の値 %i だけを正解にする", (han, correct) => {
    const accepted = HAN_COUNT_OPTIONS.filter((option) =>
      gradeChallengeAnswer("han_count", withHan(han), option),
    );
    expect(accepted).toEqual([correct]);
  });
});
