import { describe, expect, it } from "vitest";
import { TEHAI_PATTERN_KEYS } from "@mahjong-scoring/core";

import {
  isTehaiPatternGuideKey,
  tehaiPatternGuideHref,
  tehaiPatternGuideOf,
  tehaiPatternGuidesIn,
  TEHAI_PATTERN_GUIDES,
} from "./guides";

describe("手牌パターンの解説ページのレジストリ", () => {
  it("キーが一意で、手牌パターンのキーである", () => {
    const keys = TEHAI_PATTERN_GUIDES.map((guide) => guide.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of keys) expect(TEHAI_PATTERN_KEYS).toContain(key);
  });

  it("公開日は ISO 8601 の日付である", () => {
    for (const guide of TEHAI_PATTERN_GUIDES) {
      expect(guide.publishedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("解説ページを持つパターンだけを通す", () => {
    expect(isTehaiPatternGuideKey("pinfu-kuzure")).toBe(true);
    expect(isTehaiPatternGuideKey("kata-agari")).toBe(false);
  });

  it("パスは /lessons/patterns/<key>", () => {
    expect(tehaiPatternGuideHref("pinfu-kuzure")).toBe(
      "/lessons/patterns/pinfu-kuzure",
    );
    expect(tehaiPatternGuideOf("pinfu-kuzure").key).toBe("pinfu-kuzure");
  });

  it("日本語では全件、辞書を訳していない英語では 1 件も返さない", () => {
    expect(tehaiPatternGuidesIn("ja")).toEqual(TEHAI_PATTERN_GUIDES);
    expect(tehaiPatternGuidesIn("en")).toEqual([]);
  });
});
