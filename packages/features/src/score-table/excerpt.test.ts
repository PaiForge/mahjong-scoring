import { describe, expect, it } from "vitest";
import { HIGH_SCORES } from "@mahjong-scoring/core";

import { scoreTableExcerpt } from "./excerpt";
import { resolveScoreTableFocus } from "./focus";

const excerptOf = (han: number, fu: 20 | 25 | 30 | 40 | 110 | undefined) =>
  scoreTableExcerpt(
    resolveScoreTableFocus({ role: "ko", winType: "ron", han, fu }),
  );

describe("scoreTableExcerpt", () => {
  it("符×翻表は正解の符の前後 1 行ずつを出す", () => {
    expect(excerptOf(2, 40)).toEqual({
      viewMode: "normal",
      fuRows: [30, 40, 50],
    });
  });

  it("表の端では内側へずらして 3 行を保つ", () => {
    expect(excerptOf(2, 20)).toEqual({
      viewMode: "normal",
      fuRows: [20, 25, 30],
    });
    expect(excerptOf(1, 110)).toEqual({
      viewMode: "normal",
      fuRows: [90, 100, 110],
    });
  });

  it("満貫以上は区分の前後 1 行ずつを出す", () => {
    const keys = HIGH_SCORES.map((item) => item.nameKey);
    expect(excerptOf(6, undefined)).toEqual({
      viewMode: "high_score",
      highScoreKeys: keys.slice(0, 3),
    });
    expect(excerptOf(13, undefined)).toEqual({
      viewMode: "high_score",
      highScoreKeys: keys.slice(-3),
    });
  });

  it("注目先が無いときは何も出さない", () => {
    expect(
      scoreTableExcerpt(resolveScoreTableFocus(undefined)),
    ).toBeUndefined();
  });
});
