import { describe, expect, it, vi } from "vitest";

// フックは描かずに、純粋な関数だけを検査する
vi.mock("react-native", () => ({ useWindowDimensions: () => ({}) }));

const { CONTENT_MAX_WIDTH, contentWidthFor } = await import("./content-width");
const { REGULAR_MIN_WIDTH, layoutClassFor } = await import("./layout-class");

describe("contentWidthFor", () => {
  it("スマートフォンの窓では窓の幅のまま", () => {
    expect(contentWidthFor(402)).toBe(402);
  });

  it("上限より広い窓では上限で止まる", () => {
    expect(contentWidthFor(1180)).toBe(CONTENT_MAX_WIDTH);
  });
});

describe("layoutClassFor", () => {
  it("境目より 1 狭い窓は compact", () => {
    expect(layoutClassFor(REGULAR_MIN_WIDTH - 1)).toBe("compact");
  });

  it("境目の幅から regular", () => {
    expect(layoutClassFor(REGULAR_MIN_WIDTH)).toBe("regular");
  });

  it("iPad の縦・横は regular、Slide Over ほどの窓は compact", () => {
    expect(layoutClassFor(820)).toBe("regular");
    expect(layoutClassFor(1180)).toBe("regular");
    expect(layoutClassFor(375)).toBe("compact");
  });
});
