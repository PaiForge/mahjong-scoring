import { describe, expect, it } from "vitest";

import { countBadgeLabel } from "./count-badge";

describe("countBadgeLabel", () => {
  it("99 件まではその数のまま出す", () => {
    expect(countBadgeLabel(1)).toBe("1");
    expect(countBadgeLabel(99)).toBe("99");
  });

  it("99 件を超えたら 99+ にまとめる", () => {
    expect(countBadgeLabel(100)).toBe("99+");
    expect(countBadgeLabel(1234)).toBe("99+");
  });
});
