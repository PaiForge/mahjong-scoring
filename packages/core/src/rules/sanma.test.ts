import { describe, expect, it } from "vitest";
import {
  SANMA_RULE_IDS,
  SANMA_RULES,
  isNukiPeiCount,
  resolveSanmaRuleId,
  sanmaUnusedHais,
  toSanmaRuleConfig,
} from "./sanma";

describe("resolveSanmaRuleId", () => {
  it("四麻・知らない形式・値が無い保存値は四麻として読む", () => {
    expect(resolveSanmaRuleId("yonma", "tenhou")).toBeUndefined();
    expect(resolveSanmaRuleId(undefined, "tenhou")).toBeUndefined();
    expect(resolveSanmaRuleId("gonin", "tenhou")).toBeUndefined();
    expect(resolveSanmaRuleId(3, "tenhou")).toBeUndefined();
  });

  it("三麻なら選んだルール、知らないルール名は既定のルール", () => {
    expect(resolveSanmaRuleId("sanma", "mahjongSoul")).toBe("mahjongSoul");
    expect(resolveSanmaRuleId("sanma", undefined)).toBe("tenhou");
    expect(resolveSanmaRuleId("sanma", "kansai")).toBe("tenhou");
  });
});

describe("三麻のルールの卓", () => {
  it("どのルールの卓も、使わない牌と北の抜き方が同じ", () => {
    // 保存した盤面はルールの名前を持たず、どのルールでも成り立つことを前提に
    // している（`problem/archive/types.ts`）。卓の牌が違うルールを足すときは、
    // 盤面にその違いを持たせてからこのテストを直す
    const tables = SANMA_RULE_IDS.map((id) => ({
      unused: sanmaUnusedHais(SANMA_RULES[id]),
      nukiDora: SANMA_RULES[id].nukiDora,
      manzu: SANMA_RULES[id].manzu,
    }));
    for (const table of tables) expect(table).toEqual(tables[0]);
  });
});

describe("isNukiPeiCount", () => {
  it("0〜4 の整数だけが抜いた北の枚数", () => {
    expect([0, 1, 2, 3, 4].every(isNukiPeiCount)).toBe(true);
    expect([-1, 5, 1.5, "1", null, undefined].some(isNukiPeiCount)).toBe(false);
  });
});

describe("toSanmaRuleConfig", () => {
  it.each(SANMA_RULE_IDS)(
    "%s はツモ損・一萬と九萬だけの萬子・連風牌 4 符・切り上げ満貫なし",
    (id) => {
      expect(toSanmaRuleConfig(SANMA_RULES[id])).toMatchObject({
        tsumoPayment: "sanmaTsumoZon",
        manzuDoraCycle: "routou",
        doubleWindJantouFu: 4,
        kiriageMangan: false,
        fukugouYakuman: true,
      });
    },
  );

  it("単独のダブル役満は雀魂だけが採る", () => {
    expect(toSanmaRuleConfig(SANMA_RULES.tenhou).suuankouTanki).toBe(false);
    expect(toSanmaRuleConfig(SANMA_RULES.mahjongSoul)).toMatchObject({
      suuankouTanki: true,
      daisuushii: true,
      kokushiMusouJuusanmen: true,
      junseiChuurenPoutou: true,
    });
  });
});
