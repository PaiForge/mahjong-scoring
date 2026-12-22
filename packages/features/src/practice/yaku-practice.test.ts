import { describe, it, expect } from "vitest";
import {
  CONTRAST_YAKU_IDS,
  DEFAULT_RULE_SETTINGS,
  extractScoreFacts,
  generateValidScoreQuestion,
  mulberry32,
  type ScoreQuestion,
} from "@mahjong-scoring/core";
import {
  agariInput,
  kiriageOnlyWithRenfonpaiAgariPayload,
  suuankouTankiAgariPayload,
} from "../problem-facets/test-fixtures";
import { messages } from "@mahjong-scoring/messages/ja";
import { LESSON_PROBLEM_CONDITIONS } from "./score/lesson-practices";
import {
  fuBreakdownPracticeTopics,
  practiceConditionOf,
  promptedYakuIds,
  practiceCandidates,
  practiceContrastOf,
  practiceContrastYaku,
  withYakuNonExample,
  practiceQueryOf,
  practiceTopicLabel,
  practiceYakuIds,
  questionIdentity,
  type PracticeQuery,
} from "./yaku-practice";

describe("役別の出題", () => {
  const row = agariInput(suuankouTankiAgariPayload());
  it("早見表の見出しから保存IDを解決する", () => {
    expect(practiceYakuIds("断么九")).toEqual(["Tanyao"]);
    expect(practiceYakuIds("役牌")).toContain("Haku");
    expect(practiceYakuIds("ドラ")).toEqual([]);
  });
  it("不正な盤面、異なる役、元問、重複を除く", () => {
    const candidates = (name: string, exclude: string[] = []) =>
      practiceCandidates(
        [null, row, row],
        { ids: practiceYakuIds(name) },
        DEFAULT_RULE_SETTINGS,
        exclude,
      );
    expect(candidates("平和")).toHaveLength(0);
    const questions = candidates("四暗刻");
    expect(questions).toHaveLength(1);
    expect(candidates("四暗刻", questions.map(questionIdentity))).toHaveLength(
      0,
    );
  });

  describe("符・待ちの題材", () => {
    // 3 翻 50 符の嵌張ロン。連風牌 4 符の端末では 60 符になる
    const kanchan50 = agariInput(kiriageOnlyWithRenfonpaiAgariPayload());
    const candidates = (query: PracticeQuery, rules = DEFAULT_RULE_SETTINGS) =>
      practiceCandidates([row, kanchan50], query, rules, []);

    it("題材から条件を作り、扱わない値では作らない", () => {
      expect(practiceQueryOf({ kind: "yaku", name: "断么九" })).toEqual({
        ids: ["Tanyao"],
      });
      expect(practiceQueryOf({ kind: "yaku", name: "ドラ" })).toBeUndefined();
      expect(practiceQueryOf({ kind: "fu", fu: 30 })).toEqual({ fu: 30 });
      expect(practiceQueryOf({ kind: "fu", fu: 32 })).toBeUndefined();
      expect(practiceQueryOf({ kind: "machi", machi: "Kanchan" })).toEqual({
        machi: "Kanchan",
      });
    });

    it("合計符が一致する満貫未満の手だけを出す", () => {
      expect(candidates({ fu: 50 })).toHaveLength(1);
      expect(candidates({ fu: 40 })).toHaveLength(0);
    });

    it("端末のルールで合計符が変わる手は、元の符の題材から外す", () => {
      const rules = { ...DEFAULT_RULE_SETTINGS, renfonpaiAs4Fu: true };
      expect(candidates({ fu: 50 }, rules)).toHaveLength(0);
      expect(candidates({ fu: 60 }, rules)).toHaveLength(1);
    });

    it("満貫以上の手は符の題材に出さない", () => {
      const rules = {
        ...DEFAULT_RULE_SETTINGS,
        renfonpaiAs4Fu: true,
        kiriageMangan: true,
      };
      expect(candidates({ fu: 60 }, rules)).toHaveLength(0);
    });

    it("採用された解釈の待ちの形で絞る", () => {
      expect(candidates({ machi: "Kanchan" })).toHaveLength(1);
      expect(candidates({ machi: "Ryanmen" })).toHaveLength(0);
    });

    it("章の題材は、条件を持つ章だけが条件になり、章の条件で絞る", () => {
      expect(practiceQueryOf({ kind: "lesson", slug: "machi-fu" })).toEqual({
        lesson: "machi-fu",
      });
      expect(
        practiceQueryOf({ kind: "lesson", slug: "jantou-fu" }),
      ).toBeUndefined();
      expect(practiceConditionOf({ lesson: "unknown" })).toBeUndefined();
      expect(practiceConditionOf({})).toBeUndefined();
      // 3 翻 50 符の門前の嵌張ロン: 待ちの符・門前の面子手に入り、鳴いた手・平和に入らない
      expect(candidates({ lesson: "machi-fu" })).toHaveLength(1);
      expect(candidates({ lesson: "menzen-mentsu-score" })).toHaveLength(1);
      expect(candidates({ lesson: "furo-score" })).toHaveLength(0);
      expect(candidates({ lesson: "pinfu-score" })).toHaveLength(0);
      expect(candidates({ lesson: "jantou-fu" })).toHaveLength(0);
    });

    it("役の題材と、役を条件に持つ章だけが役を明かす", () => {
      expect(promptedYakuIds({ kind: "yaku", name: "断么九" })).toEqual([
        "Tanyao",
      ]);
      expect(promptedYakuIds({ kind: "yaku", name: "役牌" })).toEqual(
        expect.arrayContaining(["Ton", "Haku"]),
      );
      expect(promptedYakuIds({ kind: "lesson", slug: "pinfu-score" })).toEqual([
        "Pinfu",
      ]);
      expect(promptedYakuIds({ kind: "lesson", slug: "machi-fu" })).toEqual([]);
      expect(promptedYakuIds({ kind: "fu", fu: 40 })).toEqual([]);
    });

    it("章の題材は満貫以上の手を出さない", () => {
      const rules = {
        ...DEFAULT_RULE_SETTINGS,
        renfonpaiAs4Fu: true,
        kiriageMangan: true,
      };
      expect(candidates({ lesson: "machi-fu" }, rules)).toHaveLength(0);
    });

    it("符の内訳の題材は、満貫未満の合計符と、符の付く待ちの形だけ", () => {
      const topics = (
        scoreLevel: "Normal" | "Mangan",
        machiType?: "Kanchan" | "Ryanmen" | "Shanpon" | "Tanki",
      ) =>
        fuBreakdownPracticeTopics({
          answer: { fu: 40, scoreLevel },
          machiType,
        });
      expect(topics("Normal", "Kanchan")).toEqual([
        { kind: "fu", fu: 40 },
        { kind: "machi", machi: "Kanchan" },
      ]);
      expect(topics("Normal", "Ryanmen")).toEqual([{ kind: "fu", fu: 40 }]);
      expect(topics("Normal", "Shanpon")).toEqual([{ kind: "fu", fu: 40 }]);
      expect(topics("Mangan", "Tanki")).toEqual([
        { kind: "machi", machi: "Tanki" },
      ]);
      expect(topics("Mangan")).toEqual([]);
    });

    it("条件を持つ章は、どれも題材の名前を辞書に持つ", () => {
      for (const slug of Object.keys(LESSON_PROBLEM_CONDITIONS))
        expect(messages.reference.yaku.practice.lessonTopics).toHaveProperty([
          slug,
        ]);
    });

    it("符の題材の名前は辞書の合計符のキーで引く", () => {
      const t = (key: string, values: Record<string, string | number>) =>
        key + JSON.stringify(values);
      const tYaku = (key: string) => key;
      expect(practiceTopicLabel({ kind: "fu", fu: 30 }, t, tYaku)).toBe(
        'fuTopic{"fu":30}',
      );
      expect(
        practiceTopicLabel({ kind: "machi", machi: "Kanchan" }, t, tYaku),
      ).toBe('machiTopic{"machi":"Kanchan"}');
    });
  });
});

describe("成立例に混ぜる非成立例", () => {
  const tanyao = { kind: "yaku", name: "断么九" } as const;
  const positives = (count: number): ScoreQuestion[] =>
    Array.from({ length: count }, (_, i) => {
      const question = generateValidScoreQuestion({
        requiredYaku: ["断么九"],
        rng: mulberry32(i + 1),
      });
      if (!question) throw new Error("generation failed");
      return question;
    });
  const hasTanyao = (question: ScoreQuestion) =>
    extractScoreFacts(question)?.answer.yaku.some(
      ({ id }) => id === "Tanyao",
    ) ?? false;

  it("対照役は、早見表の項目が役 ID 1 つに対応する役だけ", () => {
    expect(practiceContrastYaku(tanyao)).toBe("Tanyao");
    expect(
      practiceContrastYaku({ kind: "yaku", name: "役牌" }),
    ).toBeUndefined();
    expect(
      practiceContrastYaku({ kind: "yaku", name: "対々和" }),
    ).toBeUndefined();
    expect(practiceContrastYaku({ kind: "fu", fu: 30 })).toBeUndefined();
    expect(
      practiceContrastYaku({ kind: "lesson", slug: "pinfu-score" }),
    ).toBeUndefined();
  });

  it("対照役のどれも、早見表の項目から引ける", () => {
    const names = ["平和", "断么九", "一盃口", "三色同順", "一気通貫"];
    expect(
      names.map((name) => practiceContrastYaku({ kind: "yaku", name })),
    ).toEqual([...CONTRAST_YAKU_IDS]);
  });

  it("問題数を保ち、非成立例の数を固定しない", () => {
    for (const size of [1, 3]) {
      const counts = new Set<number>();
      for (let seed = 1; seed <= 60; seed++) {
        const mixed = withYakuNonExample(
          positives(size),
          tanyao,
          DEFAULT_RULE_SETTINGS,
          mulberry32(seed),
        );
        expect(mixed).toHaveLength(size);
        counts.add(mixed.filter((q) => !hasTanyao(q)).length);
      }
      expect(counts.has(0)).toBe(true);
      expect(counts.has(1)).toBe(true);
      if (size === 3) expect(counts.has(2)).toBe(true);
    }
  });

  it("付く手が無いとき・対照役でない題材には混ぜない", () => {
    expect(withYakuNonExample([], tanyao, DEFAULT_RULE_SETTINGS)).toEqual([]);
    const questions = positives(2);
    expect(
      withYakuNonExample(
        questions,
        { kind: "yaku", name: "対々和" },
        DEFAULT_RULE_SETTINGS,
      ),
    ).toEqual(questions);
    expect(
      withYakuNonExample(
        questions,
        { kind: "fu", fu: 30 },
        DEFAULT_RULE_SETTINGS,
      ),
    ).toEqual(questions);
  });

  it("出題から、役が付いているかを導く（付く手にも付かない手にも）", () => {
    const mixed = withYakuNonExample(
      positives(2),
      tanyao,
      DEFAULT_RULE_SETTINGS,
      mulberry32(3),
    );
    for (const question of mixed) {
      const contrast = practiceContrastOf(tanyao, question);
      expect(contrast?.holds).toBe(hasTanyao(question));
      if (!contrast?.holds)
        expect(contrast?.otherWaits.length).toBeGreaterThan(0);
    }
    expect(
      practiceContrastOf({ kind: "fu", fu: 30 }, mixed[0]!),
    ).toBeUndefined();
  });

  it("説明の辞書キーは対照役を網羅する", () => {
    expect(
      Object.keys(messages.reference.yaku.practice.contrast.conditions).sort(),
    ).toEqual([...CONTRAST_YAKU_IDS].sort());
  });
});
