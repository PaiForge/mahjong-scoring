import { describe, expect, it } from "vitest";

import { hiddenFromAccessibility } from "./accessibility-hidden";

describe("hiddenFromAccessibility", () => {
  it("引数を省略すると両 OS とも隠す", () => {
    expect(hiddenFromAccessibility()).toEqual({
      accessibilityElementsHidden: true,
      importantForAccessibility: "no-hide-descendants",
    });
  });

  it("true なら両 OS とも隠す", () => {
    expect(hiddenFromAccessibility(true)).toEqual({
      accessibilityElementsHidden: true,
      importantForAccessibility: "no-hide-descendants",
    });
  });

  it("false なら両 OS とも隠さない", () => {
    expect(hiddenFromAccessibility(false)).toEqual({
      accessibilityElementsHidden: false,
      importantForAccessibility: "auto",
    });
  });
});
