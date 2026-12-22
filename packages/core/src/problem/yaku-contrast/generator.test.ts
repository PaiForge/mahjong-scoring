import { describe, expect, it } from "vitest";
import { HaiKind } from "@pai-forge/riichi-mahjong";
import { mulberry32 } from "../../core/random";
import { scoreYakuIdOfName } from "../../core/yaku-names";
import { detectAgariTehaiPatterns } from "../../tehai-patterns/registry";
import { buildScoreQuestion } from "../score/build-question";
import { finalizeTehai14 } from "../shared/hand-skeleton";
import {
  CONTRAST_YAKU_IDS,
  generateYakuNonExample,
  isContrastYakuId,
  yakuContrastOfAgari,
} from "./generator";

const yakuIds = (question: { yakuDetails: readonly { name: string }[] }) =>
  question.yakuDetails.map((detail) => scoreYakuIdOfName(detail.name));

describe("generateYakuNonExample", () => {
  it.each(CONTRAST_YAKU_IDS)(
    "%s が付かない和了を、どの乱数でも作れる",
    (yaku) => {
      for (let seed = 1; seed <= 200; seed++) {
        const question = generateYakuNonExample(yaku, {
          ruleConfig: {},
          rng: mulberry32(seed),
        });
        expect(question, `seed ${seed}`).toBeDefined();
        if (!question) continue;
        expect(yakuIds(question)).not.toContain(yaku);
        expect(question.tehai.exposed).toEqual([]);
        expect(question.yakuDetails.length).toBeGreaterThan(0);
      }
    },
  );

  it("一盃口の非成立例は二盃口も付かない", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const question = generateYakuNonExample("Iipeikou", {
        ruleConfig: {},
        rng: mulberry32(seed),
      });
      expect(question && yakuIds(question)).not.toContain("Ryanpeikou");
    }
  });

  it.each(["Tanyao", "Iipeikou", "SanshokuDoujun", "Ikkitsuukan"] as const)(
    "%s の非成立例は、同じ和了方法の別の待ちなら役が付く",
    (yaku) => {
      for (let seed = 1; seed <= 100; seed++) {
        const question = generateYakuNonExample(yaku, {
          ruleConfig: {},
          rng: mulberry32(seed),
        });
        if (!question) continue;
        const contrast = yakuContrastOfAgari(question, yaku);
        expect(contrast.holds).toBe(false);
        expect(contrast.otherWaits.length, `seed ${seed}`).toBeGreaterThan(0);
        expect(contrast.otherWaits).not.toContain(question.agariHai);
      }
    },
  );

  it("平和の非成立例は、順子 4 組で平和にならない手", () => {
    for (let seed = 1; seed <= 100; seed++) {
      const question = generateYakuNonExample("Pinfu", {
        ruleConfig: {},
        rng: mulberry32(seed),
      });
      if (!question) continue;
      expect(
        detectAgariTehaiPatterns(question).map((hit) => hit.key),
      ).toContain("pinfu-kuzure");
    }
  });

  it("同じ乱数からは同じ問題を作る", () => {
    const make = () =>
      generateYakuNonExample("SanshokuDoujun", {
        ruleConfig: {},
        rng: mulberry32(7),
      });
    expect(make()).toEqual(make());
  });
});

describe("yakuContrastOfAgari", () => {
  /** 23456m の 1・4・7 待ち（345p 678s 55s）。4・7 で断么九、1 では付かない */
  function agari(agariHai: typeof HaiKind.ManZu1 | typeof HaiKind.ManZu4) {
    const tehai = finalizeTehai14(
      [
        HaiKind.ManZu2,
        HaiKind.ManZu3,
        HaiKind.ManZu4,
        HaiKind.ManZu5,
        HaiKind.ManZu6,
        HaiKind.PinZu3,
        HaiKind.PinZu4,
        HaiKind.PinZu5,
        HaiKind.SouZu5,
        HaiKind.SouZu5,
        HaiKind.SouZu6,
        HaiKind.SouZu7,
        HaiKind.SouZu8,
        agariHai,
      ],
      [],
    );
    if (!tehai) throw new Error("invalid tehai");
    return buildScoreQuestion({
      tehai,
      agariHai,
      isTsumo: true,
      jikaze: HaiKind.Nan,
      bakaze: HaiKind.Ton,
      doraMarkers: [HaiKind.Haku],
      ruleConfig: {},
    })._unsafeUnwrap();
  }

  it("役なしでロンできない待ちは別の和了牌として説明しない", () => {
    const h = HaiKind;
    const tehai = finalizeTehai14(
      [
        h.ManZu2,
        h.ManZu3,
        h.ManZu4,
        h.PinZu5,
        h.PinZu5,
        h.PinZu5,
        h.SouZu6,
        h.SouZu7,
        h.SouZu8,
        h.SouZu2,
        h.SouZu3,
        h.SouZu4,
        h.PinZu6,
        h.PinZu6,
      ],
      [],
    )!;
    const question = buildScoreQuestion({
      tehai,
      agariHai: h.ManZu4,
      isTsumo: false,
      jikaze: h.Nan,
      bakaze: h.Ton,
      doraMarkers: [h.Haku],
      ruleConfig: {},
    })._unsafeUnwrap();
    expect(yakuContrastOfAgari(question, "Tanyao")).toEqual({
      yaku: "Tanyao",
      holds: true,
      otherWaits: [],
    });
  });

  it("付く和了には、付かなくなる和了牌を返す", () => {
    expect(yakuContrastOfAgari(agari(HaiKind.ManZu4), "Tanyao")).toEqual({
      yaku: "Tanyao",
      holds: true,
      otherWaits: [HaiKind.ManZu1],
    });
  });

  it("付かない和了には、付く和了牌を返す", () => {
    expect(yakuContrastOfAgari(agari(HaiKind.ManZu1), "Tanyao")).toEqual({
      yaku: "Tanyao",
      holds: false,
      otherWaits: [HaiKind.ManZu4, HaiKind.ManZu7],
    });
  });

  it("待ちで有無が変わらない役は、和了牌を返さない", () => {
    expect(yakuContrastOfAgari(agari(HaiKind.ManZu4), "Ikkitsuukan")).toEqual({
      yaku: "Ikkitsuukan",
      holds: false,
      otherWaits: [],
    });
  });
});

it("isContrastYakuId は対照役だけを通す", () => {
  expect(isContrastYakuId("Tanyao")).toBe(true);
  expect(isContrastYakuId("Toitoi")).toBe(false);
});
