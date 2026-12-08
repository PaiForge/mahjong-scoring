import { describe, expect, it } from "vitest";

import { formatAppVersion } from "./app-version-label";

describe("formatAppVersion", () => {
  it("ビルド番号があれば括弧で添える", () => {
    expect(formatAppVersion("1.2.0", "45")).toBe("1.2.0 (45)");
  });

  it("ビルド番号が無ければ版だけ", () => {
    expect(formatAppVersion("1.2.0", undefined)).toBe("1.2.0");
  });

  it("版が読めなければ出さない", () => {
    expect(formatAppVersion(undefined, "45")).toBeUndefined();
  });
});
