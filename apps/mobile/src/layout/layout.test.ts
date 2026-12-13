import { describe, expect, it, vi } from "vitest";

// フックは描かずに、純粋な関数だけを検査する
vi.mock("react-native", () => ({ useWindowDimensions: () => ({}) }));

const { CONTENT_MAX_WIDTH, contentWidthFor } = await import("./content-width");
const { REGULAR_MIN_WIDTH, layoutClassFor } = await import("./layout-class");
const {
  SESSION_ANSWER_PANE_WIDTH,
  SESSION_GUTTER,
  SESSION_HAND_PANE_MAX_WIDTH,
  SESSION_HAND_PANE_MIN_WIDTH,
  SESSION_PANE_GAP,
  sessionLayoutFor,
} = await import("./session-arrangement");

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

describe("sessionLayoutFor", () => {
  // 手牌の列がちょうど最も狭い幅になる窓の幅
  const narrowestSideBySide =
    SESSION_HAND_PANE_MIN_WIDTH +
    SESSION_GUTTER * 2 +
    SESSION_PANE_GAP +
    SESSION_ANSWER_PANE_WIDTH;

  it("スマートフォンの縦は積む", () => {
    expect(sessionLayoutFor({ width: 402, height: 874 }).arrangement).toBe(
      "stacked",
    );
  });

  it("縦長の regular の窓（iPad の縦）は積む", () => {
    expect(sessionLayoutFor({ width: 820, height: 1180 }).arrangement).toBe(
      "stacked",
    );
  });

  it("正方形の窓は積む（横長ではない）", () => {
    expect(sessionLayoutFor({ width: 1024, height: 1024 }).arrangement).toBe(
      "stacked",
    );
  });

  it("横長でも compact の窓は積む", () => {
    expect(
      sessionLayoutFor({ width: REGULAR_MIN_WIDTH - 1, height: 300 })
        .arrangement,
    ).toBe("stacked");
  });

  it("手牌の列が最も狭い幅に 1 足りない横長の窓は積む", () => {
    expect(
      sessionLayoutFor({ width: narrowestSideBySide - 1, height: 600 })
        .arrangement,
    ).toBe("stacked");
  });

  it("手牌の列が最も狭い幅ちょうど取れる横長の窓から並べる", () => {
    expect(
      sessionLayoutFor({ width: narrowestSideBySide, height: 600 }),
    ).toEqual({
      arrangement: "sideBySide",
      handPaneWidth: SESSION_HAND_PANE_MIN_WIDTH,
      answerPaneWidth: SESSION_ANSWER_PANE_WIDTH,
      panesWidth:
        SESSION_HAND_PANE_MIN_WIDTH +
        SESSION_PANE_GAP +
        SESSION_ANSWER_PANE_WIDTH,
    });
  });

  it("iPad mini の横は並べ、手牌の列は残りの幅", () => {
    expect(sessionLayoutFor({ width: 1133, height: 744 })).toMatchObject({
      arrangement: "sideBySide",
      handPaneWidth:
        1133 -
        SESSION_GUTTER * 2 -
        SESSION_PANE_GAP -
        SESSION_ANSWER_PANE_WIDTH,
    });
  });

  it("広い窓では手牌の列が上限で止まる", () => {
    expect(sessionLayoutFor({ width: 1366, height: 1024 })).toMatchObject({
      arrangement: "sideBySide",
      handPaneWidth: SESSION_HAND_PANE_MAX_WIDTH,
    });
  });
});
