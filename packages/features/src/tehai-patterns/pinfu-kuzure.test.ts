import { describe, expect, it } from "vitest";
import {
  buildScoreQuestion,
  detectAgariTehaiPatterns,
} from "@mahjong-scoring/core";

import {
  PINFU_KUZURE_KANCHAN_EXAMPLE,
  PINFU_KUZURE_YAKUHAI_JANTOU_EXAMPLE,
  pinfuKuzureFuRows,
} from "./pinfu-kuzure";

const questionOf = (
  example:
    | typeof PINFU_KUZURE_YAKUHAI_JANTOU_EXAMPLE
    | typeof PINFU_KUZURE_KANCHAN_EXAMPLE,
) =>
  buildScoreQuestion({
    ...example,
    doraMarkers: [],
    ruleConfig: {},
  })._unsafeUnwrap();

describe("平和にならない順子手の例示", () => {
  // ページの本文（雀頭が役牌ならツモで 30 符）を牌姿で裏付ける
  it("雀頭が役牌の例は、ツモで門前清自摸和のみの 1 翻 30 符になる", () => {
    const question = questionOf(PINFU_KUZURE_YAKUHAI_JANTOU_EXAMPLE);
    expect(question.answer.han).toBe(1);
    expect(question.answer.fu).toBe(30);
    expect((question.yakuDetails ?? []).map((yaku) => yaku.name)).toEqual([
      "門前清自摸和",
    ]);
  });

  // ページの本文（待ちが両面でなければロンで 40 符）を牌姿で裏付ける
  it("嵌張待ちの例は、ロンで断么九のみの 1 翻 40 符になる", () => {
    const question = questionOf(PINFU_KUZURE_KANCHAN_EXAMPLE);
    expect(question.answer.han).toBe(1);
    expect(question.answer.fu).toBe(40);
    expect((question.yakuDetails ?? []).map((yaku) => yaku.name)).toEqual([
      "断么九",
    ]);
  });

  it.each([
    ["雀頭が役牌", PINFU_KUZURE_YAKUHAI_JANTOU_EXAMPLE],
    ["嵌張待ち", PINFU_KUZURE_KANCHAN_EXAMPLE],
  ])("%s の例は、判定でも平和にならない順子手に当たる", (_name, example) => {
    const keys = detectAgariTehaiPatterns(questionOf(example)).map(
      (hit) => hit.key,
    );
    expect(keys).toContain("pinfu-kuzure");
  });
});

describe("pinfuKuzureFuRows", () => {
  it("雀頭と待ちの組み合わせから平和の 1 通りを除いた 5 通りを返す", () => {
    expect(
      pinfuKuzureFuRows().map(({ jantou, machi }) => `${jantou}:${machi}`),
    ).toEqual([
      "none:other",
      "yakuhai:ryanmen",
      "yakuhai:other",
      "renpuu:ryanmen",
      "renpuu:other",
    ]);
  });

  it("切り上げ前の合計は、ツモが 24〜28 符、ロンが 32〜36 符に収まる", () => {
    const rows = pinfuKuzureFuRows();
    expect(rows.map((row) => row.tsumoTotal)).toEqual([24, 24, 26, 26, 28]);
    expect(rows.map((row) => row.ronTotal)).toEqual([32, 32, 34, 34, 36]);
  });

  it("どの組み合わせでも、ツモは 30 符、ロンは 40 符になる", () => {
    for (const row of pinfuKuzureFuRows()) {
      expect(row.tsumoFu).toBe(30);
      expect(row.ronFu).toBe(40);
    }
  });
});
