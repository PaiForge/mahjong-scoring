import { describe, expect, it } from "vitest";

import {
  isProblemPublicId,
  PROBLEM_PUBLIC_ID_LENGTH,
  problemHref,
} from "./problem-permalink";

const PUBLIC_ID = "0123456789abcdef";

describe("isProblemPublicId", () => {
  it("小文字の 16 進 16 桁を受け付ける", () => {
    expect(PUBLIC_ID).toHaveLength(PROBLEM_PUBLIC_ID_LENGTH);
    expect(isProblemPublicId(PUBLIC_ID)).toBe(true);
  });

  it.each([
    ["大文字（同じ問題の URL を 2 つにしない）", "0123456789ABCDEF"],
    ["15 桁", "0123456789abcde"],
    ["17 桁", "0123456789abcdef0"],
    ["16 進でない文字", "0123456789abcdeg"],
    ["末尾の改行", `${PUBLIC_ID}\n`],
    ["空文字", ""],
  ])("%s は受け付けない", (_name, value) => {
    expect(isProblemPublicId(value)).toBe(false);
  });
});

describe("problemHref", () => {
  it("種別もロケールも含まないパスを返す", () => {
    expect(problemHref(PUBLIC_ID)).toBe("/problems/0123456789abcdef");
  });
});
