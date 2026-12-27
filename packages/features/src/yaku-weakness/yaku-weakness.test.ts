import { describe, expect, it } from "vitest";
import { generateYakuQuestionInRange, HaiKind } from "@mahjong-scoring/core";
import {
  analyzeYakuWeakness,
  tallyYakuAnswers,
  type YakuAnswerSummary,
} from "./analysis";
import { parseYakuAnswerSummary } from "./mobile-api";
import {
  omitPromptedYaku,
  parseYakuAnswerRecord,
  yakuAnswerRecordOfNames,
  yakuAnswerRecordOfScore,
  type YakuAnswerRecord,
} from "./record";

describe("役の解答の記録", () => {
  it("選べた役・見落とした役・誤って選んだ役を分ける", () => {
    expect(
      yakuAnswerRecordOfNames(["断么九", "平和", "立直"], ["平和", "一盃口"]),
    ).toEqual({
      correct: ["Pinfu"],
      missed: ["Tanyao", "Riichi"],
      wrong: ["Iipeikou"],
    });
  });

  it("点数計算の出題は、場風牌・自風牌を風の役牌にし、ドラを数えない", () => {
    const source = {
      bakaze: HaiKind.Ton,
      jikaze: HaiKind.Nan,
      yakuDetails: [
        { name: "場風牌", han: 1 },
        { name: "ドラ", han: 2 },
      ],
    };
    expect(yakuAnswerRecordOfScore(source, ["役牌 南"])).toEqual({
      correct: [],
      missed: ["Ton"],
      wrong: ["Nan"],
    });
  });

  it("出題で名前を見せた役は、どの結果からも除き、ほかの役は残す", () => {
    const record: YakuAnswerRecord = {
      correct: ["Tanyao"],
      missed: ["Pinfu"],
      wrong: ["Iipeikou"],
    };
    expect(omitPromptedYaku(record, ["Tanyao"])).toEqual({
      ...record,
      correct: [],
    });
    expect(omitPromptedYaku(record, ["Pinfu", "Iipeikou"])).toEqual({
      ...record,
      missed: [],
      wrong: [],
    });
    expect(omitPromptedYaku(record, [])).toEqual(record);
    expect(
      omitPromptedYaku(record, ["Tanyao", "Pinfu", "Iipeikou"]),
    ).toBeUndefined();
  });

  it("記録する役が無ければ作らない", () => {
    expect(yakuAnswerRecordOfNames([], [])).toBeUndefined();
    expect(yakuAnswerRecordOfNames(["知らない役"], [])).toBeUndefined();
  });

  it("本文は、選択肢にある役 ID・重複なし・余計な項目なしだけを通す", () => {
    const ok = { correct: ["Tanyao"], missed: [], wrong: ["Pinfu"] };
    expect(parseYakuAnswerRecord(ok)).toEqual(ok);
    expect(parseYakuAnswerRecord({ ...ok, wrong: ["Tanyao"] })).toBeUndefined();
    expect(parseYakuAnswerRecord({ ...ok, wrong: ["Bakaze"] })).toBeUndefined();
    expect(parseYakuAnswerRecord({ ...ok, wrong: ["Nope"] })).toBeUndefined();
    expect(parseYakuAnswerRecord({ ...ok, userId: "x" })).toBeUndefined();
    expect(
      parseYakuAnswerRecord({ correct: [], missed: [], wrong: [] }),
    ).toBeUndefined();
    expect(parseYakuAnswerRecord(null)).toBeUndefined();
  });
});

describe("苦手な役の分析", () => {
  const repeat = (count: number, record: YakuAnswerRecord) =>
    Array.from({ length: count }, () => record);
  const tanyaoHit: YakuAnswerRecord = {
    correct: ["Tanyao"],
    missed: [],
    wrong: [],
  };
  const tanyaoMiss: YakuAnswerRecord = {
    correct: [],
    missed: ["Tanyao"],
    wrong: [],
  };

  it("役ごとに、成立・見落とし・誤選択を数える", () => {
    expect(
      tallyYakuAnswers([
        tanyaoHit,
        tanyaoMiss,
        { correct: ["Pinfu"], missed: [], wrong: ["Tanyao"] },
      ]),
    ).toEqual({
      answers: 3,
      yaku: [
        { id: "Tanyao", expected: 2, missed: 1, wrong: 1 },
        { id: "Pinfu", expected: 1, missed: 0, wrong: 0 },
      ],
    });
  });

  it("解答が 10 回に満たなければ、どの役も挙げない", () => {
    const analysis = analyzeYakuWeakness(
      tallyYakuAnswers(repeat(9, tanyaoMiss)),
    );
    expect(analysis).toEqual({ answers: 9, enough: false, weak: [] });
  });

  it("成立 5 回以上で 3 割以上を見落とした役を、根拠の回数ごと挙げる", () => {
    const analysis = analyzeYakuWeakness(
      tallyYakuAnswers([...repeat(7, tanyaoHit), ...repeat(3, tanyaoMiss)]),
    );
    expect(analysis.weak).toEqual([
      {
        name: "断么九",
        expected: 10,
        missed: 3,
        wrong: 0,
        missesOften: true,
        picksWrongly: false,
      },
    ]);
  });

  it("成立が 4 回しか無い役は、全部見落としていても挙げない", () => {
    const analysis = analyzeYakuWeakness(
      tallyYakuAnswers([
        ...repeat(4, tanyaoMiss),
        ...repeat(6, { correct: ["Pinfu"], missed: [], wrong: [] }),
      ]),
    );
    expect(analysis.enough).toBe(true);
    expect(analysis.weak).toEqual([]);
  });

  it("3 回以上誤って選んだ役は、見落としと分けて挙げる", () => {
    const analysis = analyzeYakuWeakness(
      tallyYakuAnswers([
        ...repeat(3, { correct: ["Pinfu"], missed: [], wrong: ["Iipeikou"] }),
        ...repeat(7, { correct: ["Pinfu"], missed: [], wrong: [] }),
      ]),
    );
    expect(analysis.weak).toEqual([
      {
        name: "一盃口",
        expected: 0,
        missed: 0,
        wrong: 3,
        missesOften: false,
        picksWrongly: true,
      },
    ]);
  });

  it("複数の役牌がある手も、成立・見落とし・誤選択の各項目で一度だけ数える", () => {
    const summary = tallyYakuAnswers([
      ...repeat(9, tanyaoHit),
      {
        correct: ["Ton"],
        missed: ["Haku", "Hatsu"],
        wrong: ["Nan", "Chun", "Sha"],
      },
    ]);
    expect(summary.yakuhai).toEqual({ expected: 1, missed: 1, wrong: 1 });
    expect(analyzeYakuWeakness(parseYakuAnswerSummary(summary)!).weak).toEqual(
      [],
    );
  });

  it("役牌は風・三元牌をまとめて 1 項目にし、早見表に無い役は挙げない", () => {
    const analysis = analyzeYakuWeakness(
      tallyYakuAnswers([
        ...repeat(3, { correct: [], missed: ["Haku"], wrong: [] }),
        ...repeat(3, { correct: [], missed: ["Ton"], wrong: [] }),
        ...repeat(6, { correct: [], missed: ["MenzenTsumo"], wrong: [] }),
      ]),
    );
    expect(analysis.weak.map(({ name, expected }) => [name, expected])).toEqual(
      [["役牌", 6]],
    );
  });

  it("見落としの割合が高い順に並べ、5 つまでに絞る", () => {
    const summary: YakuAnswerSummary = {
      answers: 100,
      yaku: [
        { id: "Tanyao", expected: 10, missed: 3, wrong: 0 },
        { id: "Pinfu", expected: 10, missed: 9, wrong: 0 },
        { id: "Iipeikou", expected: 0, missed: 0, wrong: 5 },
        { id: "SanshokuDoujun", expected: 10, missed: 5, wrong: 0 },
        { id: "Ikkitsuukan", expected: 10, missed: 4, wrong: 0 },
        { id: "Toitoi", expected: 0, missed: 0, wrong: 3 },
      ],
    };
    expect(analyzeYakuWeakness(summary).weak.map(({ name }) => name)).toEqual([
      "平和",
      "三色同順",
      "一気通貫",
      "断么九",
      "一盃口",
    ]);
  });
});

describe("集計の応答の検証", () => {
  it("知らない役 ID の行だけを落とし、形が違えば捨てる", () => {
    expect(
      parseYakuAnswerSummary({
        answers: 2,
        yaku: [
          { id: "Tanyao", expected: 1, missed: 0, wrong: 0 },
          { id: "FutureYaku", expected: 1, missed: 1, wrong: 0 },
        ],
      }),
    ).toEqual({
      answers: 2,
      yaku: [{ id: "Tanyao", expected: 1, missed: 0, wrong: 0 }],
    });
    expect(parseYakuAnswerSummary({ answers: -1, yaku: [] })).toBeUndefined();
    expect(parseYakuAnswerSummary(undefined)).toBeUndefined();
  });
});

describe("役の練習の出題との対応", () => {
  it("出題の成立役の名前は、すべて記録の役 ID に写る", () => {
    for (let i = 0; i < 300; i++) {
      const question = generateYakuQuestionInRange("all");
      if (!question) continue;
      const record = yakuAnswerRecordOfNames(question.correctYakuNames, []);
      expect(record?.missed).toHaveLength(
        new Set(question.correctYakuNames).size,
      );
    }
  });
});
