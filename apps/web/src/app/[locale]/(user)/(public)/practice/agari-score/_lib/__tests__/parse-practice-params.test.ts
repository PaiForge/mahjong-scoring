import { describe, expect, it } from "vitest";
import {
  parseGeneratorOptionsFromParams,
  parseMeasureTimeFromParams,
} from "../parse-practice-params";

describe("parseGeneratorOptionsFromParams", () => {
  it("ranges 未指定時は両方の点数帯を含む", () => {
    const result = parseGeneratorOptionsFromParams(new URLSearchParams());
    expect(result.allowedRanges).toEqual(["nonMangan", "manganPlus"]);
  });

  it("ranges=non のみ指定すると nonMangan だけになる", () => {
    const result = parseGeneratorOptionsFromParams(
      new URLSearchParams("ranges=non"),
    );
    expect(result.allowedRanges).toEqual(["nonMangan"]);
  });

  it("ranges=plus のみ指定すると manganPlus だけになる", () => {
    const result = parseGeneratorOptionsFromParams(
      new URLSearchParams("ranges=plus"),
    );
    expect(result.allowedRanges).toEqual(["manganPlus"]);
  });

  it("ranges を複数指定すると両方含む", () => {
    const result = parseGeneratorOptionsFromParams(
      new URLSearchParams("ranges=non&ranges=plus"),
    );
    expect(result.allowedRanges).toEqual(["nonMangan", "manganPlus"]);
  });

  it("roles 未指定時は親・子とも含む", () => {
    const result = parseGeneratorOptionsFromParams(new URLSearchParams());
    expect(result.includeParent).toBe(true);
    expect(result.includeChild).toBe(true);
  });

  it("roles=oya のみ指定すると子を含まない", () => {
    const result = parseGeneratorOptionsFromParams(
      new URLSearchParams("roles=oya"),
    );
    expect(result.includeParent).toBe(true);
    expect(result.includeChild).toBe(false);
  });

  it("roles=ko のみ指定すると親を含まない", () => {
    const result = parseGeneratorOptionsFromParams(
      new URLSearchParams("roles=ko"),
    );
    expect(result.includeParent).toBe(false);
    expect(result.includeChild).toBe(true);
  });
});

describe("parseMeasureTimeFromParams", () => {
  it("measure=1 のときだけ回答時間を計測する", () => {
    expect(parseMeasureTimeFromParams(new URLSearchParams("measure=1"))).toBe(
      true,
    );
    expect(parseMeasureTimeFromParams(new URLSearchParams("measure=0"))).toBe(
      false,
    );
    expect(parseMeasureTimeFromParams(new URLSearchParams())).toBe(false);
  });
});

describe("parseGeneratorOptionsFromParams: yaku", () => {
  it("hand=menzen で門前手だけに絞る", () => {
    const result = parseGeneratorOptionsFromParams(
      new URLSearchParams("hand=menzen"),
    );
    expect(result.includeFuro).toBe(false);
    expect(result.requireFuro).toBe(false);
  });

  it("hand=furo で副露した手だけに絞る", () => {
    const result = parseGeneratorOptionsFromParams(
      new URLSearchParams("hand=furo"),
    );
    expect(result.includeFuro).toBe(true);
    expect(result.requireFuro).toBe(true);
  });

  it("hand 未指定時は両方出す（マージで前回条件を残さない）", () => {
    const result = parseGeneratorOptionsFromParams(new URLSearchParams(""));
    expect(result.includeFuro).toBe(true);
    expect(result.requireFuro).toBe(false);
  });

  it("yaku 未指定時は requiredYaku を undefined で明示する（マージで前回条件を残さない）", () => {
    const result = parseGeneratorOptionsFromParams(new URLSearchParams());
    expect("requiredYaku" in result).toBe(true);
    expect(result.requiredYaku).toBeUndefined();
  });

  it("yaku のトークンを役名（日本語）へ解釈する", () => {
    const result = parseGeneratorOptionsFromParams(
      new URLSearchParams("yaku=pinfu&yaku=tanyao"),
    );
    expect(result.requiredYaku).toEqual(["平和", "断么九"]);
  });

  it("未知のトークンは捨て、有効なものだけ残す", () => {
    const result = parseGeneratorOptionsFromParams(
      new URLSearchParams("yaku=kokushi&yaku=pinfu"),
    );
    expect(result.requiredYaku).toEqual(["平和"]);
  });
});

describe("parseGeneratorOptionsFromParams の table", () => {
  const sanma = new URLSearchParams("table=sanma-tenhou");

  it("readsTable を渡した練習だけが三麻として読む", () => {
    expect(
      parseGeneratorOptionsFromParams(sanma, { readsTable: true }).sanma,
    ).toBe("tenhou");
    // 聴牌形の点数計算は三麻に対応していない。URL に書かれていても四麻
    expect(parseGeneratorOptionsFromParams(sanma).sanma).toBeUndefined();
  });

  it("未指定・未知の値は四麻で、キーは省かない（マージで前回の三麻を残さない）", () => {
    for (const query of ["", "table=sanma", "table=kansai"]) {
      const result = parseGeneratorOptionsFromParams(
        new URLSearchParams(query),
        { readsTable: true },
      );
      expect("sanma" in result).toBe(true);
      expect(result.sanma).toBeUndefined();
    }
  });
});
