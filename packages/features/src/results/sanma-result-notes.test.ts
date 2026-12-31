import { describe, expect, it } from "vitest";
import {
  HaiKind,
  SANMA_RULES,
  toSanmaRuleConfig,
  type ScoreQuestion,
} from "@mahjong-scoring/core";

import { generateValidScoreQuestion, mulberry32 } from "@mahjong-scoring/core";
import {
  buildSanmaHanNotes,
  buildSanmaResultNotes,
  buildSanmaResultNotesOfResult,
} from "./sanma-result-notes";
import { toScoreQuestionResult } from "./score-question-result";

const t = (key: string, values: Record<string, string>) =>
  `${key}:${Object.entries(values)
    .map(([k, v]) => `${k}=${v}`)
    .join(",")}`;

type NotesQuestion = Parameters<typeof buildSanmaResultNotes>[0];

/** 三麻（天鳳）の子の満貫ツモ。抜いた北 1 枚、表示牌は白 */
const KO_TSUMO: NotesQuestion = {
  sanma: { rule: "tenhou", nukiPeiCount: 1 },
  isTsumo: true,
  jikaze: HaiKind.Nan,
  ruleConfig: toSanmaRuleConfig(SANMA_RULES.tenhou),
  doraMarkers: [HaiKind.Haku],
  yakuDetails: [
    { name: "立直", han: 1 },
    { name: "抜きドラ", han: 1 },
  ],
  answer: {
    han: 5,
    fu: 30,
    scoreLevel: "Mangan",
    yakumanMultiplier: 0,
    payment: { type: "koTsumo", amount: [2000, 4000], koPayerCount: 1 },
  } as ScoreQuestion["answer"],
};

describe("buildSanmaResultNotes", () => {
  it("四麻の問題には何も添えない", () => {
    expect(
      buildSanmaResultNotes({ ...KO_TSUMO, sanma: undefined }, t),
    ).toBeUndefined();
  });

  it("子のツモは 2 人ぶんの足し算と、四麻との差を出す", () => {
    expect(buildSanmaResultNotes(KO_TSUMO, t)).toEqual({
      tsumoTotal: "result.sanma.tsumoKo:ko=2000,oya=4000,total=6000",
      tsumoLoss: "result.sanma.tsumoLoss:loss=2000",
      nukiPeiIsDora: undefined,
    });
  });

  it("親のツモは 1 人ぶん × 2 人で出す", () => {
    const notes = buildSanmaResultNotes(
      {
        ...KO_TSUMO,
        jikaze: HaiKind.Ton,
        answer: {
          ...KO_TSUMO.answer,
          payment: { type: "oyaTsumo", amount: 4000, koPayerCount: 2 },
        } as ScoreQuestion["answer"],
      },
      t,
    );
    expect(notes?.tsumoTotal).toBe(
      "result.sanma.tsumoOya:each=4000,total=8000",
    );
    expect(notes?.tsumoLoss).toBe("result.sanma.tsumoLoss:loss=4000");
  });

  const RON: NotesQuestion = {
    ...KO_TSUMO,
    isTsumo: false,
    answer: {
      ...KO_TSUMO.answer,
      payment: { type: "ron", amount: 8000 },
    } as ScoreQuestion["answer"],
  };

  it("ロンは四麻と同じなので、合計を添えない", () => {
    expect(buildSanmaResultNotes(RON, t)).toBeUndefined();
  });

  it("表示牌が西なら、抜いた北がドラにも数えられることを添える（裏の表示牌でも）", () => {
    expect(
      buildSanmaResultNotes({ ...RON, doraMarkers: [HaiKind.Sha] }, t),
    ).toEqual({ nukiPeiIsDora: "result.sanma.nukiPeiIsDora:count=1" });
    expect(
      buildSanmaResultNotes({ ...RON, uraDoraMarkers: [HaiKind.Sha] }, t)
        ?.nukiPeiIsDora,
    ).toBeDefined();
  });

  it("内訳に抜きドラの行が無い（北を抜いていない・役満）問題には、ドラの補足を添えない", () => {
    expect(
      buildSanmaResultNotes(
        {
          ...RON,
          doraMarkers: [HaiKind.Sha],
          sanma: { rule: "tenhou", nukiPeiCount: 0 },
          yakuDetails: [{ name: "立直", han: 1 }],
        },
        t,
      ),
    ).toBeUndefined();
  });
});

describe("保存した結果から組む補足", () => {
  const questions = Array.from({ length: 400 }, (_, seed) =>
    generateValidScoreQuestion({
      sanma: "tenhou",
      rng: mulberry32(seed + 1),
    }),
  ).filter((question) => question !== undefined);

  it("答え合わせ（出題から組む補足）と同じ文になる", () => {
    const notes = questions.map((question) =>
      buildSanmaResultNotes(question, t),
    );
    // ツモの合計とドラの補足の両方が実際に出ている列で比べる
    expect(notes.some((note) => note?.tsumoTotal !== undefined)).toBe(true);
    expect(notes.some((note) => note?.nukiPeiIsDora !== undefined)).toBe(true);
    expect(
      questions.map((question) =>
        buildSanmaResultNotesOfResult(
          toScoreQuestionResult(question, undefined),
          t,
        ),
      ),
    ).toEqual(notes);
  });

  it("翻数だけを答える練習では、ドラの補足だけを出す", () => {
    for (const question of questions) {
      const { question: snapshot } = toScoreQuestionResult(question, undefined);
      if (snapshot === undefined) throw new Error("出題が無い");
      const note = buildSanmaHanNotes(snapshot, t);
      expect(note?.tsumoTotal).toBeUndefined();
      expect(note?.nukiPeiIsDora).toBe(
        buildSanmaResultNotes(question, t)?.nukiPeiIsDora,
      );
    }
  });

  it("四麻の結果・出題を持たない結果には何も添えない", () => {
    const question = generateValidScoreQuestion({ rng: mulberry32(1) });
    if (!question) throw new Error("出題が無い");
    const result = toScoreQuestionResult(question, undefined);
    expect(buildSanmaResultNotesOfResult(result, t)).toBeUndefined();
    expect(
      buildSanmaResultNotesOfResult({ ...result, question: undefined }, t),
    ).toBeUndefined();
  });
});
