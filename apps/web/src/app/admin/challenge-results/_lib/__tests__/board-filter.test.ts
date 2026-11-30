import { describe, expect, it } from "vitest";

import { isExamMenuType } from "@mahjong-scoring/features/practice-menu-types";

import {
  boardFilterValue,
  FILTERABLE_PRACTICES,
  parseBoardFilter,
} from "../board-filter";

const NONE = { menuType: undefined, leaderboardKey: undefined };

describe("parseBoardFilter", () => {
  const practice = FILTERABLE_PRACTICES[0];
  const variant = practice.variants[0];

  it("練習だけの値は、その練習のバリアントすべて", () => {
    expect(parseBoardFilter(practice.menuType)).toEqual({
      menuType: practice.menuType,
      leaderboardKey: undefined,
    });
  });

  it("練習とバリアントの値は、その土俵 1 つ", () => {
    expect(
      parseBoardFilter(boardFilterValue(practice.menuType, variant)),
    ).toEqual({ menuType: practice.menuType, leaderboardKey: variant });
  });

  it("空・レジストリに無い練習・無いバリアント・区切りの多すぎる値は絞り込まない", () => {
    expect(parseBoardFilter("")).toEqual(NONE);
    expect(parseBoardFilter("no_such_practice")).toEqual(NONE);
    expect(parseBoardFilter(`${practice.menuType}:no_such_variant`)).toEqual(
      NONE,
    );
    expect(parseBoardFilter(`${practice.menuType}:${variant}:x`)).toEqual(NONE);
  });

  it("昇級試験は絞り込みに並ばない（記録を残さない）", () => {
    expect(FILTERABLE_PRACTICES.some((p) => isExamMenuType(p.menuType))).toBe(
      false,
    );
  });
});
