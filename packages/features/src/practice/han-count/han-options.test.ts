import { describe, expect, it } from "vitest";

import {
  HAN_COUNT_OPTIONS,
  hanCountAnswerComparison,
  hanCountOptionLabel,
  toHanCountAnswer,
} from "./han-options";

/** キーと引数が見える翻訳関数（取り違えを検出するため素通しにしない） */
const t = (key: string, values?: Readonly<Record<string, string | number>>) =>
  values === undefined ? `<${key}>` : `<${key}:${JSON.stringify(values)}>`;

describe("HAN_COUNT_OPTIONS", () => {
  it("1〜4翻のあとに満貫・跳満・倍満・三倍満・役満のしきい値が並ぶ", () => {
    expect(HAN_COUNT_OPTIONS).toEqual([1, 2, 3, 4, 5, 6, 8, 11, 13]);
  });
});

describe("toHanCountAnswer", () => {
  it.each([
    [1, 1],
    [4, 4],
    [5, 5],
    [6, 6],
    [7, 6],
    [8, 8],
    [10, 8],
    [11, 11],
    [12, 11],
    [13, 13],
    [16, 13],
    [26, 13],
  ])("%i翻 → %i", (han, expected) => {
    expect(toHanCountAnswer(han)).toBe(expected);
  });

  it("丸めた値はどれも選択肢にある", () => {
    for (let han = 1; han <= 30; han++) {
      expect(HAN_COUNT_OPTIONS).toContain(toHanCountAnswer(han));
    }
  });
});

describe("hanCountOptionLabel", () => {
  it("4翻以下は翻数、5翻以上は区分名", () => {
    expect(hanCountOptionLabel(4, t)).toBe('<hanOption:{"count":4}>');
    expect(hanCountOptionLabel(5, t)).toBe("<tierOption.mangan>");
    expect(hanCountOptionLabel(6, t)).toBe("<tierOption.haneman>");
    expect(hanCountOptionLabel(8, t)).toBe("<tierOption.baiman>");
    expect(hanCountOptionLabel(11, t)).toBe("<tierOption.sanbaiman>");
    expect(hanCountOptionLabel(13, t)).toBe("<tierOption.yakuman>");
  });
});

describe("hanCountAnswerComparison", () => {
  it("正解も回答も 4翻以下なら過不足を出す", () => {
    const comparison = hanCountAnswerComparison(3, 4, t);
    expect(comparison.correct).toBe('<hanOption:{"count":3}>');
    expect(comparison.user).toBe('<hanOption:{"count":4}>');
    expect(comparison.difference).toMatchObject({ correct: 3, user: 4 });
  });

  it("どちらかが区分なら過不足を出さない（しきい値の差は数え違いの翻数ではない）", () => {
    expect(hanCountAnswerComparison(6, 8, t).difference).toBeUndefined();
    expect(hanCountAnswerComparison(4, 5, t).difference).toBeUndefined();
    expect(hanCountAnswerComparison(5, 3, t)).toMatchObject({
      correct: "<tierOption.mangan>",
      user: '<hanOption:{"count":3}>',
      difference: undefined,
    });
  });

  it("無回答なら回答も過不足も無い", () => {
    expect(hanCountAnswerComparison(2, undefined, t)).toMatchObject({
      user: undefined,
      difference: undefined,
    });
  });
});
