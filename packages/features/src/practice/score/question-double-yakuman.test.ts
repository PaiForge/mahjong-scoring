import { SANMA_RULES, toSanmaRuleConfig } from "@mahjong-scoring/core";
import { describe, expect, it } from "vitest";

import {
  questionAllowsDoubleYakuman,
  questionAnswerRules,
  questionUsesKiriageMangan,
} from "./question-double-yakuman";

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

describe("問題の回答欄のルール", () => {
  const sanma = (rule: "tenhou" | "mahjongSoul") =>
    ({
      sanma: { rule, nukiPeiCount: 0 },
      ruleConfig: toSanmaRuleConfig(SANMA_RULES[rule]),
    }) as const;

  it("切り上げ満貫は、四麻は端末の設定、三麻は問題のルール（どちらも無し）に従う", () => {
    expect(questionUsesKiriageMangan({ ruleConfig: {} }, true)).toBe(true);
    expect(questionUsesKiriageMangan(sanma("tenhou"), true)).toBe(false);
  });

  it("四麻の問題は undefined を返し、フォームが端末の設定を読む", () => {
    expect(questionAnswerRules({ ruleConfig: {} })).toBeUndefined();
  });

  // 天鳳も役満の複合を合算するので、26 翻以上の正解がありうる
  it("三麻の問題は問題のルールから選択肢を決める", () => {
    for (const rule of ["tenhou", "mahjongSoul"] as const) {
      expect(questionAnswerRules(sanma(rule))).toEqual({
        kiriageMangan: false,
        allowDoubleYakuman: true,
        sanmaRule: rule,
      });
    }
  });
});
