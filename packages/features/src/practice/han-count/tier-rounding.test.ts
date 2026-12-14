import { describe, expect, it } from "vitest";

import { buildTierRounding } from "./tier-rounding";

/** キーと引数が見える翻訳関数（取り違えを検出するため素通しにしない） */
const t = (key: string, values?: Readonly<Record<string, string | number>>) =>
  values === undefined ? `<${key}>` : `<${key}:${JSON.stringify(values)}>`;

/** 各役の翻数を並べた内訳（役名は位置で振る） */
function detailsOf(...hans: readonly number[]) {
  return hans.map((han, index) => ({ name: `役${index}`, han }));
}

describe("buildTierRounding", () => {
  it("幅のある区分は「6〜7翻は 跳満」", () => {
    expect(buildTierRounding(detailsOf(6, 1), 6, t)).toEqual({
      label: '<tierRoundedLabel.range:{"min":6,"max":7}>',
      value: "<tierOption.haneman>",
    });
  });

  it("満貫は 5翻だけなので「5翻は 満貫」", () => {
    expect(buildTierRounding(detailsOf(3, 2), 5, t)).toEqual({
      label: '<tierRoundedLabel.single:{"han":5}>',
      value: "<tierOption.mangan>",
    });
  });

  it("役満は上限が無いので「13翻以上は 役満」。13翻を超えても同じ", () => {
    const expected = {
      label: '<tierRoundedLabel.atLeast:{"min":13}>',
      value: "<tierOption.yakuman>",
    };
    expect(buildTierRounding(detailsOf(13), 13, t)).toEqual(expected);
    expect(buildTierRounding(detailsOf(13, 2, 1), 13, t)).toEqual(expected);
  });

  it("正解が 4翻以下なら出さない", () => {
    expect(buildTierRounding(detailsOf(2, 2), 4, t)).toBeUndefined();
  });

  it("内訳の合計を丸めた値が正解と食い違えば出さない", () => {
    expect(buildTierRounding(detailsOf(8, 1), 6, t)).toBeUndefined();
    expect(buildTierRounding(detailsOf(3, 1), 5, t)).toBeUndefined();
  });
});
