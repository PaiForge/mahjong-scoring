import { SANMA_RULE_IDS } from "@mahjong-scoring/core";
import { describe, expect, it } from "vitest";

import { parseTableParam, tableTokenOf } from "./table-param";

describe("対局の形式の URL パラメータ", () => {
  it("四麻は URL に載せない", () => {
    expect(tableTokenOf(undefined)).toBeUndefined();
  });

  it("三麻のルールは形式とルールを 1 つの値にまとめる", () => {
    expect(tableTokenOf("tenhou")).toBe("sanma-tenhou");
    expect(tableTokenOf("mahjongSoul")).toBe("sanma-mahjong-soul");
  });

  it.each(SANMA_RULE_IDS)("%s は載せた値から読み戻せる", (rule) => {
    expect(parseTableParam(tableTokenOf(rule) ?? null)).toBe(rule);
  });

  it("未指定・未知の値は四麻として読む", () => {
    expect(parseTableParam(null)).toBeUndefined();
    expect(parseTableParam("")).toBeUndefined();
    expect(parseTableParam("sanma")).toBeUndefined();
    expect(parseTableParam("tenhou")).toBeUndefined();
    expect(parseTableParam("yonma")).toBeUndefined();
  });
});
