import { describe, expect, it } from "vitest";

import { isYakuQuestionInRange, YAKU_RANGES } from "./range";
import { generateYakuQuestionInRange } from "./generator";
import { YAKU_OPTION_GROUPS } from "../../core/yaku-names";
import { seededRandom } from "../../test/seeded-random";

describe("isYakuQuestionInRange", () => {
  it("one-han は正解がすべて門前 1 翻の役のときだけ含む", () => {
    expect(isYakuQuestionInRange(["役牌 中", "断么九"], "one-han")).toBe(true);
    expect(isYakuQuestionInRange(["役牌 中", "対々和"], "one-han")).toBe(
      false,
    );
    expect(isYakuQuestionInRange(["四暗刻"], "one-han")).toBe(false);
  });

  it("two-han-plus は門前 2 翻以上の役（役満を含む）を 1 つでも含めば含む", () => {
    expect(isYakuQuestionInRange(["役牌 中", "対々和"], "two-han-plus")).toBe(
      true,
    );
    expect(isYakuQuestionInRange(["清一色"], "two-han-plus")).toBe(true);
    expect(isYakuQuestionInRange(["四暗刻"], "two-han-plus")).toBe(true);
    expect(isYakuQuestionInRange(["役牌 中", "断么九"], "two-han-plus")).toBe(
      false,
    );
  });

  it("鳴いて 1 翻に下がる役も門前の翻数で 2 翻以上に数える", () => {
    expect(isYakuQuestionInRange(["三色同順"], "two-han-plus")).toBe(true);
    expect(isYakuQuestionInRange(["三色同順"], "one-han")).toBe(false);
  });

  it("all はどの正解も含む", () => {
    expect(isYakuQuestionInRange(["役牌 中"], "all")).toBe(true);
    expect(isYakuQuestionInRange(["四暗刻"], "all")).toBe(true);
  });

  it("選択肢に無い役名は 1 翻の範囲にも 2 翻以上の範囲にも入れない", () => {
    expect(isYakuQuestionInRange(["未知の役"], "one-han")).toBe(false);
    expect(isYakuQuestionInRange(["未知の役"], "two-han-plus")).toBe(false);
  });

  it("1 翻の範囲と 2 翻以上の範囲は、選択肢のどの役でも重ならず漏れもない", () => {
    for (const name of YAKU_OPTION_GROUPS.flatMap((group) => group.names)) {
      const inOne = isYakuQuestionInRange([name], "one-han");
      const inTwoPlus = isYakuQuestionInRange([name], "two-han-plus");
      expect(inOne !== inTwoPlus).toBe(true);
    }
  });
});

describe("generateYakuQuestionInRange", () => {
  it.each(YAKU_RANGES)("%s の範囲に収まる問題だけを作る", (range) => {
    const rng = seededRandom(20261214);
    for (let i = 0; i < 50; i++) {
      const question = generateYakuQuestionInRange(range, undefined, rng);
      expect(question).toBeDefined();
      if (question === undefined) return;
      expect(isYakuQuestionInRange(question.correctYakuNames, range)).toBe(
        true,
      );
    }
  });
});
