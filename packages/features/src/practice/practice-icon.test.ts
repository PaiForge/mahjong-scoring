import { describe, expect, it } from "vitest";

import { isExamMenuType, PRACTICE_MENU_TYPES } from "../practice-menu-types";
import { PRACTICE_ICONS } from "./practice-icon";
import type { PracticeIconShape } from "./practice-icon";

/** 図形が 24 四方の枠に収まる範囲（x の最小・最大と y の最小・最大） */
function boundsOf(shape: PracticeIconShape): readonly number[] | undefined {
  switch (shape.type) {
    case "rect":
      return [shape.x, shape.x + shape.width, shape.y, shape.y + shape.height];
    case "dot":
      return [
        shape.cx - shape.r,
        shape.cx + shape.r,
        shape.cy - shape.r,
        shape.cy + shape.r,
      ];
    case "path":
      return undefined;
  }
}

describe("PRACTICE_ICONS", () => {
  it.each(PRACTICE_MENU_TYPES)(
    "%s は試験なら帯、それ以外は線画",
    (menuType) => {
      const icon = PRACTICE_ICONS[menuType];
      expect(icon.kind).toBe(isExamMenuType(menuType) ? "belt" : "stroke");
    },
  );

  it.each(PRACTICE_MENU_TYPES.filter((menuType) => !isExamMenuType(menuType)))(
    "%s の図形は 24 四方に収まる",
    (menuType) => {
      const icon = PRACTICE_ICONS[menuType];
      if (icon.kind !== "stroke") throw new Error("線画ではない");
      expect(icon.shapes.length).toBeGreaterThan(0);
      for (const shape of icon.shapes) {
        const bounds = boundsOf(shape);
        if (bounds === undefined) continue;
        for (const value of bounds) {
          expect(value).toBeGreaterThanOrEqual(0);
          expect(value).toBeLessThanOrEqual(24);
        }
      }
    },
  );
});
