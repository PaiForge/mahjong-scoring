import { describe, expect, it } from "vitest";

import {
  type UserActivity,
  buildActiveUserStats,
  frequencyBucketOf,
  mostActiveUsers,
} from "../active-user-stats";

const PERIOD = { startDate: "2026-12-04", endDate: "2026-12-06" } as const;
const PREVIOUS = { startDate: "2026-12-01", endDate: "2026-12-03" } as const;

function user(
  userId: string,
  days: number,
  previousDays: number,
  lastDay = "2026-12-04",
): UserActivity {
  return { userId, days, previousDays, lastDay };
}

const BASE = {
  countsByDay: new Map([
    ["2026-12-01", 1],
    ["2026-12-04", 3],
    ["2026-12-06", 3],
  ]),
  users: [
    user("new", 1, 0),
    user("retained", 2, 1),
    user("returned", 3, 0),
    user("churned", 0, 1),
  ],
  period: PERIOD,
  previous: PREVIOUS,
  signedUpInPeriod: new Set(["new"]),
  recordsSince: "2026-11-01",
  todayKey: "2026-12-25",
} as const;

describe("buildActiveUserStats", () => {
  it("期間内の人数は日ごとの合計ではなく、使った人の数", () => {
    const { series } = buildActiveUserStats(BASE);

    expect(series.total).toBe(3);
    expect(series.previousTotal).toBe(2);
    expect(series.daily.map((d) => d.count)).toEqual([3, 0, 3]);
    expect(series.previousDaily.map((d) => d.count)).toEqual([1, 0, 0]);
  });

  it("平均は日ごとの人数の平均で、定着率はそれを期間内の人数で割る", () => {
    const stats = buildActiveUserStats(BASE);

    expect(stats.series.averagePerDay).toBe(2);
    expect(stats.stickiness).toBeCloseTo(2 / 3);
  });

  it("新規・継続・復帰・離脱に分ける", () => {
    expect(buildActiveUserStats(BASE).lifecycle).toEqual({
      new: 1,
      retained: 1,
      returned: 1,
      churned: 1,
    });
  });

  it("使った日数ごとに、両方の期間の人数を数える", () => {
    expect(buildActiveUserStats(BASE).frequency).toEqual([
      { bucket: "d1", total: 1, previousTotal: 2 },
      { bucket: "d2to3", total: 2, previousTotal: 0 },
      { bucket: "d4to7", total: 0, previousTotal: 0 },
      { bucket: "d8plus", total: 0, previousTotal: 0 },
    ]);
  });

  it("直前の期間が記録の開始日より前にかかるなら比べない", () => {
    const stats = buildActiveUserStats({ ...BASE, recordsSince: "2026-12-02" });

    expect(stats.series.previousTotal).toBe(0);
    expect(stats.series.previousDaily).toEqual([]);
    expect(stats.lifecycle).toBeUndefined();
    expect(stats.frequency.every((row) => row.previousTotal === 0)).toBe(true);
  });

  it("記録の開始日より前の日は 0 人ではなく不明として、グラフと平均から落とす", () => {
    const { series } = buildActiveUserStats({
      ...BASE,
      recordsSince: "2026-12-06",
    });

    expect(series.daily).toEqual([{ date: "2026-12-06", count: 3 }]);
    expect(series.averagePerDay).toBe(3);
  });

  it("今日より後の日は落とす（終了日を未来にしても平均が下がらない）", () => {
    const { series } = buildActiveUserStats({
      ...BASE,
      todayKey: "2026-12-04",
    });

    expect(series.daily).toEqual([{ date: "2026-12-04", count: 3 }]);
  });

  it("まだ 1 行も記録が無ければ、平均も定着率も無い", () => {
    const stats = buildActiveUserStats({
      ...BASE,
      countsByDay: new Map(),
      users: [],
      recordsSince: undefined,
    });

    expect(stats.series.total).toBe(0);
    expect(stats.series.daily).toEqual([]);
    expect(stats.series.averagePerDay).toBeUndefined();
    expect(stats.stickiness).toBeUndefined();
  });
});

describe("frequencyBucketOf", () => {
  it.each([
    [1, "d1"],
    [2, "d2to3"],
    [3, "d2to3"],
    [4, "d4to7"],
    [7, "d4to7"],
    [8, "d8plus"],
  ])("%i 日は %s", (days, bucket) => {
    expect(frequencyBucketOf(days)).toBe(bucket);
  });
});

describe("mostActiveUsers", () => {
  it("日数、最後に使った日、ID の順に並べ、期間内に使っていない人を除く", () => {
    const top = mostActiveUsers(
      [
        user("c", 2, 0, "2026-12-05"),
        user("b", 2, 0, "2026-12-05"),
        user("a", 2, 0, "2026-12-04"),
        user("gone", 0, 9, "2026-12-03"),
        user("most", 3, 0, "2026-12-04"),
      ],
      3,
    );

    expect(top.map((u) => u.userId)).toEqual(["most", "b", "c"]);
  });
});
