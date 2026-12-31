import { describe, expect, it } from "vitest";

import { resolveTableMode, YONMA_MODE } from "./table-mode";

describe("resolveTableMode", () => {
  it("会員が三麻を保存していれば、選んだルールの三麻になる", () => {
    expect(
      resolveTableMode(
        { tableFormat: "sanma", sanmaRule: "mahjongSoul" },
        true,
      ),
    ).toEqual({ tableFormat: "sanma", sanmaRule: "mahjongSoul" });
  });

  it("四麻のあいだは、保存した三麻のルールを出さない", () => {
    expect(
      resolveTableMode(
        { tableFormat: "yonma", sanmaRule: "mahjongSoul" },
        true,
      ),
    ).toEqual(YONMA_MODE);
  });

  it("切り替えを使えない人は、三麻を保存していても四麻になる", () => {
    expect(
      resolveTableMode({ tableFormat: "sanma", sanmaRule: "tenhou" }, false),
    ).toEqual(YONMA_MODE);
  });

  it("壊れた保存値は、形式なら四麻・ルールなら既定のルールとして読む", () => {
    expect(
      resolveTableMode({ tableFormat: "goma", sanmaRule: "tenhou" }, true),
    ).toEqual(YONMA_MODE);
    expect(
      resolveTableMode({ tableFormat: "sanma", sanmaRule: "unknown" }, true),
    ).toEqual({ tableFormat: "sanma", sanmaRule: "tenhou" });
  });
});
