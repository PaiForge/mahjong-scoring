import { describe, expect, it } from "vitest";

import { answerModeKey, heldAnswerMode } from "./answer-mode";
import type { ScorePracticeModeFlags } from "./generator-options";

const scoreOnly: ScorePracticeModeFlags = {
  requireYaku: false,
  requireHanFu: false,
  exactHan: false,
  requireFuForMangan: false,
};
const withHanFu: ScorePracticeModeFlags = {
  ...scoreOnly,
  requireHanFu: true,
};

describe("answerModeKey", () => {
  it("中身が同じなら参照が違っても同じ文字列になる", () => {
    expect(answerModeKey({ ...withHanFu })).toBe(answerModeKey(withHanFu));
  });

  it("4 値のどれか 1 つでも違えば別の文字列になる", () => {
    const keys = new Set(
      (
        [
          "requireYaku",
          "requireHanFu",
          "exactHan",
          "requireFuForMangan",
        ] as const
      ).map((flag) => answerModeKey({ ...scoreOnly, [flag]: true })),
    );
    keys.add(answerModeKey(scoreOnly));
    expect(keys.size).toBe(5);
  });
});

describe("heldAnswerMode", () => {
  it("答え合わせ中は保存した設定が変わっても保持中の答え方を返す", () => {
    expect(heldAnswerMode(scoreOnly, withHanFu, true)).toBe(scoreOnly);
  });

  it("答え合わせの外では保存した設定に従う", () => {
    expect(heldAnswerMode(scoreOnly, withHanFu, false)).toBe(withHanFu);
  });

  it("中身が同じなら保持中の参照を保つ", () => {
    expect(heldAnswerMode(withHanFu, { ...withHanFu }, false)).toBe(withHanFu);
  });
});
