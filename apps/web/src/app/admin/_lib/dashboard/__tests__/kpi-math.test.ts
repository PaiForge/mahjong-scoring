import { describe, expect, it } from "vitest";

import {
  bucketTotals,
  formatPercentChange,
  formatRatio,
  percentChange,
  seriesFromCounts,
} from "../kpi-math";

const PERIOD = { startDate: "2026-03-04", endDate: "2026-03-06" } as const;
const PREVIOUS = { startDate: "2026-03-01", endDate: "2026-03-03" } as const;

describe("seriesFromCounts", () => {
  it("2 つの期間に分け、件数の無い日を 0 で埋め、期間の外の日を無視する", () => {
    const series = seriesFromCounts(
      new Map([
        ["2026-02-28", 100],
        ["2026-03-01", 2],
        ["2026-03-03", 1],
        ["2026-03-04", 4],
        ["2026-03-06", 5],
      ]),
      PERIOD,
      PREVIOUS,
    );

    expect(series.daily.map((d) => d.count)).toEqual([4, 0, 5]);
    expect(series.previousDaily.map((d) => d.count)).toEqual([2, 0, 1]);
    expect(series.total).toBe(9);
    expect(series.previousTotal).toBe(3);
    expect(series.averagePerDay).toBe(3);
  });
});

describe("bucketTotals", () => {
  it("区分を渡した順に、0 件の区分も含めて両方の期間で数える", () => {
    const totals = bucketTotals(
      [
        { bucket: "ios", date: "2026-02-28" },
        { bucket: "ios", date: "2026-03-02" },
        { bucket: "ios", date: "2026-03-04" },
        { bucket: "ios", date: "2026-03-06" },
      ],
      ["web", "ios"],
      PERIOD,
      PREVIOUS,
    );

    expect(totals).toEqual([
      { bucket: "web", total: 0, previousTotal: 0 },
      { bucket: "ios", total: 2, previousTotal: 1 },
    ]);
  });
});

describe("増減率", () => {
  it("直前が 0 なら率を持たない", () => {
    expect(percentChange(5, 0)).toBeUndefined();
    expect(percentChange(0, 8)).toBe(-100);
    expect(percentChange(150, 100)).toBe(50);
  });

  it("符号を必ず書き、丸めて 0 になるものには付けない", () => {
    expect(formatPercentChange(12.34)).toBe("+12.3%");
    expect(formatPercentChange(-4.56)).toBe("−4.6%");
    expect(formatPercentChange(-0.04)).toBe("0.0%");
    expect(formatPercentChange(1234.5)).toBe("+1,234.5%");
  });

  it("比を % で書く", () => {
    expect(formatRatio(0.2308)).toBe("23.1%");
  });
});
