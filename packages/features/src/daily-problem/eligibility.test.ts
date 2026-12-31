import { DEFAULT_RULE_SETTINGS, SANMA_RULE_IDS } from "@mahjong-scoring/core";
import { describe, expect, it } from "vitest";

import {
  DAILY_PROBLEM_RULE_VARIANTS,
  isDailyProblemEligible,
} from "./eligibility";
import { buildDailyProblemQuestion } from "./question";
import {
  eligibleAgariPayload,
  eligibleSanmaAgariPayload,
  kazoeYakumanAgariPayload,
  kiriageBoundaryAgariPayload,
  otherEligibleAgariPayload,
  renfonpaiAgariPayload,
  sanmaYakumanAgariPayload,
  yakumanAgariPayload,
} from "./test-fixtures";

describe("isDailyProblemEligible", () => {
  it("連風牌の符（2 / 4）× 切り上げ満貫（無 / 有）の 4 通りのルールで確かめる", () => {
    expect(
      DAILY_PROBLEM_RULE_VARIANTS.map(({ renfonpaiAs4Fu, kiriageMangan }) => [
        renfonpaiAs4Fu,
        kiriageMangan,
      ]),
    ).toEqual([
      [false, false],
      [false, true],
      [true, false],
      [true, true],
    ]);
  });

  it("どのルール設定で組み立てても正解が同じで役満でない手は出せる", () => {
    expect(isDailyProblemEligible(eligibleAgariPayload())).toBe(true);
    expect(isDailyProblemEligible(otherEligibleAgariPayload())).toBe(true);
  });

  it("切り上げ満貫の有無で点数が割れる手（30 符 4 翻）は出さない", () => {
    expect(isDailyProblemEligible(kiriageBoundaryAgariPayload())).toBe(false);
  });

  it("連風牌の雀頭の符（2 / 4）で正解が割れる手は出さない", () => {
    expect(isDailyProblemEligible(renfonpaiAgariPayload())).toBe(false);
  });

  it("役満の手はルールで割れなくても出さない（日課の 1 問として極端）", () => {
    expect(isDailyProblemEligible(yakumanAgariPayload())).toBe(false);
  });

  it("数え役満（役満役は無いが 13 翻以上）の手も出さない", () => {
    const payload = kazoeYakumanAgariPayload();
    const answer = buildDailyProblemQuestion(
      payload,
      DEFAULT_RULE_SETTINGS,
    )._unsafeUnwrap().answer;
    // 盤面が意図どおり「役満役なしの 13 翻以上」であることを先に確かめる
    expect(answer.yakumanMultiplier).toBe(0);
    expect(answer.han).toBeGreaterThanOrEqual(13);

    expect(isDailyProblemEligible(payload)).toBe(false);
  });

  it("三麻の手は、どの三麻のルールでも正解が同じなら出せる", () => {
    const payload = eligibleSanmaAgariPayload();
    const answers = SANMA_RULE_IDS.map((rule) =>
      JSON.stringify(
        buildDailyProblemQuestion(
          payload,
          DEFAULT_RULE_SETTINGS,
          rule,
        )._unsafeUnwrap().answer,
      ),
    );
    expect(new Set(answers).size).toBe(1);
    expect(isDailyProblemEligible(payload)).toBe(true);
  });

  it("三麻でも、役満の手と組み立て直せない盤面（抜いた北が範囲の外）は出さない", () => {
    expect(isDailyProblemEligible(sanmaYakumanAgariPayload())).toBe(false);
    expect(
      isDailyProblemEligible({
        ...eligibleSanmaAgariPayload(),
        sanma: { nukiPeiCount: 9 },
      }),
    ).toBe(false);
  });

  it("組み立て直せない盤面（和了牌が手牌に無い）は出さない", () => {
    expect(
      isDailyProblemEligible({ ...eligibleAgariPayload(), agariHai: 33 }),
    ).toBe(false);
  });
});
