import { describe, expect, it } from "vitest";

import { fillDateRange } from "../aggregate-by-day";

describe("fillDateRange", () => {
  it("カウント Map から範囲内の連続した日を生成する", () => {
    const counts = new Map([["2026-06-02", 5]]);

    const result = fillDateRange("2026-06-01", "2026-06-03", counts);

    expect(result).toEqual([
      { date: "2026-06-01", count: 0 },
      { date: "2026-06-02", count: 5 },
      { date: "2026-06-03", count: 0 },
    ]);
  });

  it("開始日と終了日が同じ場合は 1 日のみ返す", () => {
    const result = fillDateRange("2026-06-01", "2026-06-01", new Map());

    expect(result).toEqual([{ date: "2026-06-01", count: 0 }]);
  });
});
