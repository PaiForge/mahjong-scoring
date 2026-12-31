import { describe, expect, it } from "vitest";
import {
  SANMA_RULE_IDS,
  SANMA_RULES,
  resolveSanmaRuleId,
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
