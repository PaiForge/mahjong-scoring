import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { HaiKind } from "@mahjong-scoring/core";
// 牌を描くので TileImageProvider で包む render を使う
import { render } from "@/test/tile-image-render";

import { TehaiDisplay } from "./tehai-display";

vi.mock("next-intl", async () => await import("@/test/intl-mock"));
vi.mock("use-intl", async () => await import("@/test/intl-mock"));

const tehai = { closed: [HaiKind.PinZu1, HaiKind.PinZu1], exposed: [] };
const context = {
  bakaze: HaiKind.Ton,
  jikaze: HaiKind.Nan,
  doraMarkers: [HaiKind.Haku],
} as const;

describe("TehaiDisplay の三麻の表示", () => {
  it("四麻の盤面は「三麻」も抜きドラも出さない", () => {
    render(<TehaiDisplay tehai={tehai} context={context} />);

    expect(screen.queryByText("sanma.badge")).toBeNull();
    expect(screen.queryByText("sanma.nukiDora")).toBeNull();
  });

  it("三麻の盤面は「三麻」を名乗り、抜いた北を枚数ぶん並べる", () => {
    const { container } = render(
      <TehaiDisplay
        tehai={tehai}
        context={{ ...context, sanma: { rule: "tenhou", nukiPeiCount: 2 } }}
      />,
    );

    expect(screen.getByText("sanma.badge")).toBeDefined();
    const label = screen.getByText("sanma.nukiDora");
    // 名札の隣の牌列が 2 枚
    expect(label.parentElement?.querySelectorAll("img, svg").length).toBe(2);
    expect(container).toBeDefined();
  });

  it("抜いた北が 0 枚なら抜きドラの名札ごと出さない", () => {
    render(
      <TehaiDisplay
        tehai={tehai}
        context={{ ...context, sanma: { rule: "tenhou", nukiPeiCount: 0 } }}
      />,
    );

    expect(screen.getByText("sanma.badge")).toBeDefined();
    expect(screen.queryByText("sanma.nukiDora")).toBeNull();
  });
});
