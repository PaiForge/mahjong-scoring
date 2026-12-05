import { describe, expect, it } from "vitest";

import {
  activityRecordsPeriod,
  summarizeActivity,
  type ActivityDayEntry,
} from "./activity-summary";

// 2026-12-05（土）12:00 JST。今週は 11/30（月）から、先週は 11/23 から
const NOW = new Date("2026-12-05T03:00:00Z");

const days: readonly ActivityDayEntry[] = [
  { date: "2026-11-29", exp: 25, expByMenuType: { yaku_han: 25 } },
  { date: "2026-11-30", exp: 0, expByMenuType: {} },
  {
    date: "2026-12-04",
    exp: 25,
    expByMenuType: { jantou_fu: 20, new_menu: 5 },
  },
  { date: "2026-12-05", exp: 10, expByMenuType: { jantou_fu: 10 } },
];

describe("summarizeActivity", () => {
  it("選んだ日が無ければ並べた日々の合計と内訳（多い順・知らない種別はその他）", () => {
    expect(summarizeActivity(days, undefined)).toEqual({
      total: 60,
      breakdown: {
        rows: [
          { menuType: "jantou_fu", exp: 30 },
          { menuType: "yaku_han", exp: 25 },
        ],
        otherExp: 5,
      },
    });
  });

  it("選んだ日があればその日だけ", () => {
    expect(summarizeActivity(days, "2026-12-05")).toEqual({
      total: 10,
      breakdown: { rows: [{ menuType: "jantou_fu", exp: 10 }], otherExp: 0 },
    });
  });

  it("活動の無い日は合計 0・内訳なし", () => {
    expect(summarizeActivity(days, "2026-11-30")).toEqual({
      total: 0,
      breakdown: { rows: [], otherExp: 0 },
    });
  });
});

describe("activityRecordsPeriod", () => {
  it("その練習の最も新しい日が今週なら今週", () => {
    expect(activityRecordsPeriod(days, "jantou_fu", NOW)).toBe("thisWeek");
  });

  it("先週の分だけの練習は先週", () => {
    expect(activityRecordsPeriod(days, "yaku_han", NOW)).toBe("lastWeek");
  });

  it("先週より前でも今月・先月に入れば月で開く", () => {
    const old: ActivityDayEntry[] = [
      { date: "2026-11-10", exp: 5, expByMenuType: { yaku_han: 5 } },
    ];
    expect(activityRecordsPeriod(old, "yaku_han", NOW)).toBe("lastMonth");
  });

  it("経験値の無い練習・どの期間にも入らない日は undefined", () => {
    expect(activityRecordsPeriod(days, "machi_fu", NOW)).toBeUndefined();
    const older: ActivityDayEntry[] = [
      { date: "2026-09-01", exp: 5, expByMenuType: { yaku_han: 5 } },
    ];
    expect(activityRecordsPeriod(older, "yaku_han", NOW)).toBeUndefined();
  });
});
