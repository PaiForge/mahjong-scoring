import { describe, expect, it } from "vitest";
import { z } from "zod";

import { createCodeGuard, parseWithSchema } from "./mobile-api-parse";

describe("parseWithSchema", () => {
  const schema = z.object({ count: z.number() });

  it("スキーマに合う値はそのまま返す", () => {
    expect(parseWithSchema(schema, { count: 3 })).toEqual({ count: 3 });
  });

  it("スキーマに合わない値は undefined を返す", () => {
    expect(parseWithSchema(schema, { count: "3" })).toBeUndefined();
    expect(parseWithSchema(schema, null)).toBeUndefined();
  });

  it("スキーマが変換した後の値を返す", () => {
    const withDefault = z.object({ n: z.number().default(7) });
    expect(parseWithSchema(withDefault, {})).toEqual({ n: 7 });
  });
});

describe("createCodeGuard", () => {
  const CODES = ["notFound", "alreadyAnswered"] as const;
  const isCode = createCodeGuard(CODES);

  it("列挙した値は通す", () => {
    for (const code of CODES) expect(isCode(code)).toBe(true);
  });

  it("列挙に無い文字列は通さない", () => {
    expect(isCode("unauthorized")).toBe(false);
    expect(isCode("")).toBe(false);
    expect(isCode("NotFound")).toBe(false);
  });

  it("文字列でない値は通さない", () => {
    expect(isCode(undefined)).toBe(false);
    expect(isCode(null)).toBe(false);
    expect(isCode(0)).toBe(false);
    expect(isCode(["notFound"])).toBe(false);
    expect(isCode({ code: "notFound" })).toBe(false);
  });

  it("通した値を列挙の要素の型に絞り込む", () => {
    const value: unknown = "notFound";
    if (isCode(value)) {
      const narrowed: (typeof CODES)[number] = value;
      expect(narrowed).toBe("notFound");
    } else {
      expect.unreachable();
    }
  });
});
