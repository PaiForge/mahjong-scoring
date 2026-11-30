import { describe, expect, it } from "vitest";

import { parseMaxPace, secondsPerAnswer } from "../pace";

describe("secondsPerAnswer", () => {
  it("時間を答えた数（正答 + ミス）で割る", () => {
    expect(
      secondsPerAnswer({ timeTaken: 60, score: 27, incorrectAnswers: 3 }),
    ).toBe(2);
  });

  it("解答の無い記録はペースを持たない", () => {
    expect(
      secondsPerAnswer({ timeTaken: 60, score: 0, incorrectAnswers: 0 }),
    ).toBeUndefined();
  });
});

describe("parseMaxPace", () => {
  it("正の数はそのまま上限になる", () => {
    expect(parseMaxPace("0.5")).toBe(0.5);
    expect(parseMaxPace(" 2 ")).toBe(2);
  });

  it("空・数でない・0 以下は上限なし", () => {
    expect(parseMaxPace("")).toBeUndefined();
    expect(parseMaxPace("abc")).toBeUndefined();
    expect(parseMaxPace("0")).toBeUndefined();
    expect(parseMaxPace("-1")).toBeUndefined();
    expect(parseMaxPace("Infinity")).toBeUndefined();
  });
});
