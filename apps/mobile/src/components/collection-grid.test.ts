import { describe, expect, it, vi } from "vitest";

// フックは描かずに、純粋な関数だけを検査する
vi.mock("react-native", () => ({
  StyleSheet: { create: <T>(styles: T) => styles },
  View: "View",
  useWindowDimensions: () => ({}),
}));

const { collectionColumns } = await import("./collection-grid");
const { REGULAR_MIN_WIDTH, layoutClassFor } = await import("../layout");

describe("collectionColumns", () => {
  it("境目より 1 狭い窓（599）は 1 列", () => {
    expect(collectionColumns(layoutClassFor(REGULAR_MIN_WIDTH - 1))).toBe(1);
    expect(REGULAR_MIN_WIDTH - 1).toBe(599);
  });

  it("境目の幅（600）から 2 列", () => {
    expect(collectionColumns(layoutClassFor(REGULAR_MIN_WIDTH))).toBe(2);
  });

  it("スマートフォンは 1 列、iPad の縦・横は 2 列", () => {
    expect(collectionColumns(layoutClassFor(402))).toBe(1);
    expect(collectionColumns(layoutClassFor(820))).toBe(2);
    expect(collectionColumns(layoutClassFor(1180))).toBe(2);
  });
});
