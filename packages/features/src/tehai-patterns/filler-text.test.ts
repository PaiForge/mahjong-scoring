import { describe, expect, it } from "vitest";

import { toFillerText } from "./filler-text";

describe("toFillerText", () => {
  it("長さ・改行・半角の位置を保ち、文は残さない", () => {
    expect(toFillerText("合計は24符です。\n次へ")).toBe(
      "手牌の00待ちを見\n符と",
    );
  });

  it("用語マークアップは表示語の長さで数える", () => {
    expect(toFillerText("[[fu|符]]点")).toBe("手牌");
  });
});
