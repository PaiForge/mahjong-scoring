import { describe, expect, it } from "vitest";
import { YAKU_RANGES } from "@mahjong-scoring/core";

import { ALL_VARIANT, practiceMenuBySlug } from "../../practice-menu-types";
import { YAKU_VARIANT_RANGES } from "./variants";

describe("YAKU_VARIANT_RANGES", () => {
  const ranges = Object.values(YAKU_VARIANT_RANGES);

  it("レジストリの役選択練習のバリアントをすべて、過不足なく覆う", () => {
    expect(new Set(Object.keys(YAKU_VARIANT_RANGES))).toEqual(
      new Set(practiceMenuBySlug("yaku").variants),
    );
  });

  it("どの出題範囲も core の範囲の語彙にある", () => {
    for (const range of ranges) {
      expect(YAKU_RANGES).toContain(range);
    }
  });

  it("バリアントごとに別の出題範囲を指す", () => {
    expect(new Set(ranges).size).toBe(ranges.length);
  });

  it("「すべて」は範囲を絞らない（範囲を持つ前の出題と同じ）", () => {
    expect(YAKU_VARIANT_RANGES[ALL_VARIANT]).toBe("all");
  });
});
