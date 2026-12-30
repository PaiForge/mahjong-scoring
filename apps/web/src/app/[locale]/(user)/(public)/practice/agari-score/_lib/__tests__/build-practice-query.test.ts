import { describe, expect, it } from "vitest";
import { SCORE_FILTERABLE_YAKU } from "@mahjong-scoring/core";
import {
  buildScorePracticeQuery,
  type ScorePracticeQueryInput,
} from "../build-practice-query";
import {
  parseGeneratorOptionsFromParams,
  parseMeasureTimeFromParams,
} from "../parse-practice-params";

const BASE: ScorePracticeQueryInput = {
  measureTime: false,
  targetScoreRanges: ["nonMangan", "manganPlus"],
  includeParent: true,
  includeChild: true,
  targetYaku: [],
};
const PRO = { hasPracticeTools: true, includeYakuFilter: true };

function roundTrip(input: ScorePracticeQueryInput, options = PRO) {
  const params = new URLSearchParams(buildScorePracticeQuery(input, options));
  return {
    measureTime: parseMeasureTimeFromParams(params),
    generator: parseGeneratorOptionsFromParams(params),
  };
}

describe("buildScorePracticeQuery", () => {
  it("既定の設定は読む側の既定に戻る", () => {
    const { measureTime, generator } = roundTrip(BASE);
    expect(measureTime).toBe(false);
    expect(generator.allowedRanges).toEqual(["nonMangan", "manganPlus"]);
    expect(generator.includeParent).toBe(true);
    expect(generator.includeChild).toBe(true);
  });

  // 答え方は保存した設定ストアから読む。URL に載せると、解答中の切り替えで
  // URL が変わり、盤面が出題し直して成績と無料枠を失う
  it("答え方は載せず、出題条件だけを載せる", () => {
    const params = new URLSearchParams(buildScorePracticeQuery(BASE, PRO));
    expect([...new Set(params.keys())]).toEqual(["roles"]);
  });

  it("回答時間の計測は Pro のときだけ載せる", () => {
    const input = { ...BASE, measureTime: true };
    expect(roundTrip(input).measureTime).toBe(true);
    expect(
      roundTrip(input, { ...PRO, hasPracticeTools: false }).measureTime,
    ).toBe(false);
  });

  it("点数帯は片方だけ選んだときに載せ、親子はそれぞれ載せる", () => {
    const { generator } = roundTrip({
      ...BASE,
      targetScoreRanges: ["manganPlus"],
      includeParent: false,
    });
    expect(generator.allowedRanges).toEqual(["manganPlus"]);
    expect(generator.includeParent).toBe(false);
    expect(generator.includeChild).toBe(true);
  });

  it("役の絞り込みは聴牌形の点数計算では載せない", () => {
    const input = { ...BASE, targetYaku: [SCORE_FILTERABLE_YAKU[0]] };
    expect(buildScorePracticeQuery(input, PRO)).toContain("yaku=");
    expect(
      buildScorePracticeQuery(input, { ...PRO, includeYakuFilter: false }),
    ).not.toContain("yaku=");
  });
});

describe("buildScorePracticeQuery の対局の形式", () => {
  it("四麻は URL に載せない（今までの URL と同じ）", () => {
    expect(buildScorePracticeQuery(BASE, PRO)).not.toContain("table=");
    expect(
      buildScorePracticeQuery({ ...BASE, sanmaRule: undefined }, PRO),
    ).toBe(buildScorePracticeQuery(BASE, PRO));
  });

  it("三麻のルールを載せると、table を読む練習が同じルールで読み戻す", () => {
    const query = buildScorePracticeQuery(
      { ...BASE, sanmaRule: "mahjongSoul" },
      PRO,
    );
    expect(query).toContain("table=sanma-mahjong-soul");
    expect(
      parseGeneratorOptionsFromParams(new URLSearchParams(query), {
        readsTable: true,
      }).sanma,
    ).toBe("mahjongSoul");
  });
});
