import { SANMA_RULES, toSanmaRuleConfig } from "@mahjong-scoring/core";
import { describe, expect, it } from "vitest";

import { questionAllowsDoubleYakuman } from "./question-double-yakuman";

describe("問題のダブル役満の採否", () => {
  it("問題が無い・四麻の問題は端末の設定に従う", () => {
    expect(questionAllowsDoubleYakuman(undefined, true)).toBe(true);
    expect(questionAllowsDoubleYakuman(undefined, false)).toBe(false);
    expect(questionAllowsDoubleYakuman({ ruleConfig: {} }, true)).toBe(true);
    expect(
      questionAllowsDoubleYakuman(
        { ruleConfig: { suuankouTanki: true } },
        false,
      ),
    ).toBe(false);
  });

  it("三麻の問題は問題のルールに従い、端末の設定を読まない", () => {
    const question = {
      sanma: { rule: "mahjongSoul", nukiPeiCount: 0 },
      ruleConfig: toSanmaRuleConfig(SANMA_RULES.mahjongSoul),
    } as const;
    expect(questionAllowsDoubleYakuman(question, false)).toBe(true);
    expect(
      questionAllowsDoubleYakuman(
        { sanma: question.sanma, ruleConfig: {} },
        true,
      ),
    ).toBe(false);
  });
});
