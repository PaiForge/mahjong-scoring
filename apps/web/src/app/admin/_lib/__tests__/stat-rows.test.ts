import { describe, expect, it } from "vitest";

import { compareStrings, summarizeStatRows } from "../stat-rows";

describe("summarizeStatRows", () => {
  it("累計と期間内の件数を全行で足し、累計の最大を横棒の分母にする", () => {
    expect(
      summarizeStatRows([
        { total: 5, inPeriod: 2 },
        { total: 12, inPeriod: 0 },
        { total: 3, inPeriod: 3 },
      ]),
    ).toEqual({ total: 20, inPeriod: 5, maxTotal: 12 });
  });

  it("行が無ければすべて 0", () => {
    expect(summarizeStatRows([])).toEqual({
      total: 0,
      inPeriod: 0,
      maxTotal: 0,
    });
  });
});

describe("compareStrings", () => {
  it("昇順に並べる比較結果を返す", () => {
    expect(compareStrings("a", "b")).toBe(-1);
    expect(compareStrings("b", "a")).toBe(1);
    expect(compareStrings("a", "a")).toBe(0);
  });

  it("ロケールの照合順ではなくコード単位の順で比べる", () => {
    expect(["b", "a", "B"].sort(compareStrings)).toEqual(["B", "a", "b"]);
  });
});
