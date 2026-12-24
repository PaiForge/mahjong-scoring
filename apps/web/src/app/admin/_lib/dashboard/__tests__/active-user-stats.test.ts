import { describe, expect, it } from "vitest";

import { buildActiveUserStats } from "../active-user-stats";

const RANGE = { startDate: "2026-12-01", endDate: "2026-12-07" } as const;

describe("buildActiveUserStats", () => {
  it("期間の全日を、利用の無い日も 0 人として並べる", () => {
    const stats = buildActiveUserStats(
      new Map([
        ["2026-12-01", 3],
        ["2026-12-03", 4],
      ]),
      5,
      RANGE,
      "2026-11-01",
      "2026-12-25",
    );

    expect(stats.daily).toHaveLength(7);
    expect(stats.daily[0]).toEqual({ date: "2026-12-01", count: 3 });
    expect(stats.daily[1]).toEqual({ date: "2026-12-02", count: 0 });
    expect(stats.total).toBe(5);
  });

  it("平均は日ごとの人数の合計 ÷ 日数（期間内の人数 ÷ 日数ではない）", () => {
    const stats = buildActiveUserStats(
      new Map([
        ["2026-12-01", 3],
        ["2026-12-03", 4],
      ]),
      5,
      RANGE,
      "2026-11-01",
      "2026-12-25",
    );

    expect(stats.averagePerDay).toBe(1);
  });

  it("記録の開始日より前の日は 0 人ではなく不明として、グラフと平均から落とす", () => {
    const stats = buildActiveUserStats(
      new Map([
        ["2026-12-06", 2],
        ["2026-12-07", 4],
      ]),
      4,
      RANGE,
      "2026-12-06",
      "2026-12-25",
    );

    expect(stats.daily.map((d) => d.date)).toEqual([
      "2026-12-06",
      "2026-12-07",
    ]);
    expect(stats.averagePerDay).toBe(3);
  });

  it("今日より後の日は落とす（終了日を未来にしても平均が下がらない）", () => {
    const stats = buildActiveUserStats(
      new Map([["2026-12-01", 2]]),
      2,
      RANGE,
      "2026-11-01",
      "2026-12-02",
    );

    expect(stats.daily.map((d) => d.date)).toEqual([
      "2026-12-01",
      "2026-12-02",
    ]);
    expect(stats.averagePerDay).toBe(1);
  });

  it("期間がまるごと記録の開始日より前なら、数える日が無い", () => {
    const stats = buildActiveUserStats(
      new Map(),
      0,
      RANGE,
      "2026-12-20",
      "2026-12-25",
    );

    expect(stats.daily).toEqual([]);
    expect(stats.averagePerDay).toBeUndefined();
    expect(stats.recordsSince).toBe("2026-12-20");
  });

  it("まだ 1 行も記録が無ければ、開始日も数字も無い", () => {
    const stats = buildActiveUserStats(
      new Map(),
      0,
      RANGE,
      undefined,
      "2026-12-25",
    );

    expect(stats).toEqual({
      total: 0,
      averagePerDay: undefined,
      daily: [],
      recordsSince: undefined,
    });
  });
});
