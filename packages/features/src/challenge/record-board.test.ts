import { describe, expect, it } from "vitest";

import { recordBoardKey } from "./record-board";

const BOARD = { menuType: "score_calculation", variant: "default" } as const;

describe("recordBoardKey", () => {
  it("四麻のキーは形式を持たなかった頃と同じ", () => {
    expect(recordBoardKey({ ...BOARD, tableFormat: "yonma" })).toBe(
      "score_calculation:default",
    );
  });

  it("三麻は四麻と別のキーになる", () => {
    expect(recordBoardKey({ ...BOARD, tableFormat: "sanma" })).toBe(
      "score_calculation:default:sanma",
    );
  });
});
