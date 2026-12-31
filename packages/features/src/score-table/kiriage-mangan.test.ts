import { describe, expect, it } from "vitest";
import { SANMA_RULES } from "@mahjong-scoring/core";

import { tableUsesKiriageMangan } from "./kiriage-mangan";

describe("tableUsesKiriageMangan", () => {
  it("四麻は端末の設定に従う", () => {
    expect(tableUsesKiriageMangan("yonma", true)).toBe(true);
    expect(tableUsesKiriageMangan("yonma", false)).toBe(false);
  });

  it("三麻は端末の設定に関わらず採らない", () => {
    expect(tableUsesKiriageMangan("sanma", true)).toBe(false);
    expect(tableUsesKiriageMangan("sanma", false)).toBe(false);
  });

  it("三麻のルールはどれも切り上げ満貫を採らない（採るルールを足したら関数を直す）", () => {
    expect(
      Object.values(SANMA_RULES).filter((rule) => rule.kiriageMangan),
    ).toEqual([]);
  });
});
