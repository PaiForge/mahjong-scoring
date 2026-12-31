import {
  HaiKind,
  SANMA_RULES,
  buildScoreQuestion,
  countDora,
  toSanmaRuleConfig,
} from "@mahjong-scoring/core";
import { describe, expect, it } from "vitest";

import {
  YAKU_DEMO_CONTEXT,
  YAKU_DEMO_SANMA_CONTEXT,
  YAKU_DEMO_SELECTED,
  YAKU_DEMO_TEHAI,
} from "./yaku-how-to-play";

describe("役の選択の見本", () => {
  it.each([
    { name: "四麻", context: YAKU_DEMO_CONTEXT, ruleConfig: {} },
    {
      name: "三麻",
      context: YAKU_DEMO_SANMA_CONTEXT,
      ruleConfig: toSanmaRuleConfig(
        SANMA_RULES[YAKU_DEMO_SANMA_CONTEXT.sanma.rule],
      ),
    },
  ])(
    "$name: 選択済みに見せる役が、その手で成立する役と一致する",
    ({ context, ruleConfig }) => {
      const built = buildScoreQuestion({
        ...context,
        tehai: YAKU_DEMO_TEHAI,
        ruleConfig,
      });
      if (built.isErr()) throw new Error(built.error);
      expect(new Set(built.value.yakuDetails?.map(({ name }) => name))).toEqual(
        YAKU_DEMO_SELECTED,
      );
    },
  );

  it("ドラは手牌に乗らず、三麻の卓に無い二萬〜八萬も使わない", () => {
    expect(countDora(YAKU_DEMO_TEHAI, YAKU_DEMO_CONTEXT.doraMarkers)).toBe(0);
    expect(
      YAKU_DEMO_TEHAI.closed.filter(
        (hai) => hai > HaiKind.ManZu1 && hai < HaiKind.ManZu9,
      ),
    ).toEqual([]);
  });
});
