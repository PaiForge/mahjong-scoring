import { describe, expect, it } from "vitest";

import { BANNER_SNOOZE_MS, isBannerDue } from "./banner-dismissal";

const NOW = Date.UTC(2026, 11, 4);

describe("isBannerDue", () => {
  it("閉じた記録が無ければ出す", () => {
    expect(isBannerDue(null, NOW)).toBe(true);
  });

  it("閉じてから期間が経っていなければ出さない", () => {
    expect(isBannerDue(String(NOW - BANNER_SNOOZE_MS + 1), NOW)).toBe(false);
  });

  it("閉じてから期間が経ったらまた出す", () => {
    expect(isBannerDue(String(NOW - BANNER_SNOOZE_MS), NOW)).toBe(true);
  });

  it.each(["", "abc", "NaN", "Infinity"])(
    "読めない記録は閉じていないとみなす: %j",
    (stored) => {
      expect(isBannerDue(stored, NOW)).toBe(true);
    },
  );
});
