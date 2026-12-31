import { describe, expect, it } from "vitest";
import {
  HaiKind,
  SANMA_RULES,
  toSanmaRuleConfig,
  type ScoreQuestion,
} from "@mahjong-scoring/core";

import { buildSanmaResultNotes } from "./sanma-result-notes";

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
