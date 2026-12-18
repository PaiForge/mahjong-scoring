import { describe, expect, it } from "vitest";

import { isUuidShape } from "../uuid";

describe("isUuidShape", () => {
  it("8-4-4-4-12 の 16 進を通す（大文字・版のビットを問わない）", () => {
    expect(isUuidShape("0b5f3c1e-2a4d-4c6b-9e8f-1a2b3c4d5e6f")).toBe(true);
    expect(isUuidShape("0B5F3C1E-2A4D-4C6B-9E8F-1A2B3C4D5E6F")).toBe(true);
    expect(isUuidShape("00000000-0000-0000-0000-000000000001")).toBe(true);
  });

  it("長さが 36 でも区切りの位置が違うものや 16 進以外を含むものは弾く", () => {
    expect(isUuidShape("-".repeat(36))).toBe(false);
    expect(isUuidShape("0b5f3c1e2a4d-4c6b-9e8f-1a2b3c4d5e6f-")).toBe(false);
    expect(isUuidShape("0b5f3c1e-2a4d-4c6b-9e8f-1a2b3c4d5e6g")).toBe(false);
    expect(isUuidShape("report-1")).toBe(false);
    expect(isUuidShape("")).toBe(false);
  });

  it("文字列でない値は弾く（Server Action の引数の型は約束でしかない）", () => {
    expect(isUuidShape(undefined)).toBe(false);
    expect(isUuidShape(null)).toBe(false);
    expect(isUuidShape(["0b5f3c1e-2a4d-4c6b-9e8f-1a2b3c4d5e6f"])).toBe(false);
    expect(isUuidShape({ id: "0b5f3c1e-2a4d-4c6b-9e8f-1a2b3c4d5e6f" })).toBe(
      false,
    );
  });
});
