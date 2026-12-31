import { describe, expect, it } from "vitest";
import { parseResultSearchParams } from "./parse-result-search-params";

describe("parseResultSearchParams 対局の形式", () => {
  it("三麻の指定をルールとして読む", () => {
    expect(
      parseResultSearchParams({ table: "sanma-tenhou" }, "score-calculation")
        .sanmaRule,
    ).toBe("tenhou");
    expect(
      parseResultSearchParams({ table: "sanma-mahjong-soul" }, "han-count")
        .sanmaRule,
    ).toBe("mahjongSoul");
  });

  it.each([
    ["指定なし", {}],
    ["知らない値", { table: "bogus" }],
    ["同じ名前が複数ある", { table: ["sanma-tenhou", "sanma-tenhou"] }],
  ])("%s は四麻", (_label, params) => {
    expect(
      parseResultSearchParams(params, "score-calculation").sanmaRule,
    ).toBeUndefined();
  });

  it("三麻に対応していない練習では、指定があっても四麻", () => {
    expect(
      parseResultSearchParams({ table: "sanma-tenhou" }, "score-table")
        .sanmaRule,
    ).toBeUndefined();
  });
});
