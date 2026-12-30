import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { createScoreSettingsStore } from "@mahjong-scoring/features/settings/use-score-settings-store";

import { TableFormatCard } from "./table-format-card";

vi.mock("next-intl", async () => await import("@/test/intl-mock"));
vi.mock("use-intl", async () => await import("@/test/intl-mock"));

/** 保存値を持つ設定ストア（メモリ上） */
function storeWith(state: Record<string, unknown> = {}) {
  const data = new Map<string, string>([
    ["test-settings", JSON.stringify({ state, version: 0 })],
  ]);
  return createScoreSettingsStore("test-settings", {
    storage: () => ({
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => void data.set(key, value),
      removeItem: (key) => void data.delete(key),
    }),
  });
}

const pressed = (name: string) =>
  screen.getByRole("button", { name }).getAttribute("aria-pressed");

describe("TableFormatCard", () => {
  it("既定は四麻で、三麻のルールと注記を出さない", () => {
    render(<TableFormatCard settingsStore={storeWith()} />);

    expect(pressed("tableFormat.yonma")).toBe("true");
    expect(screen.queryByText("sanma.ruleLabel")).toBeNull();
    expect(screen.queryByText("setup.sanmaNote")).toBeNull();
  });

  it("三麻を選ぶと保存し、三麻のルール（既定は天鳳）と注記を出す", () => {
    const store = storeWith();
    render(<TableFormatCard settingsStore={store} />);

    fireEvent.click(screen.getByRole("button", { name: "tableFormat.sanma" }));

    expect(store.getState().tableFormat).toBe("sanma");
    expect(pressed("sanma.rules.tenhou")).toBe("true");
    expect(screen.getByText("setup.sanmaNote")).toBeDefined();

    fireEvent.click(
      screen.getByRole("button", { name: "sanma.rules.mahjongSoul" }),
    );
    expect(store.getState().sanmaRule).toBe("mahjongSoul");
  });

  it("知らない保存値は四麻・既定のルールとして描く", () => {
    const { unmount } = render(
      <TableFormatCard settingsStore={storeWith({ tableFormat: "gonin" })} />,
    );
    expect(pressed("tableFormat.yonma")).toBe("true");
    unmount();

    render(
      <TableFormatCard
        settingsStore={storeWith({ tableFormat: "sanma", sanmaRule: "kansai" })}
      />,
    );
    expect(pressed("sanma.rules.tenhou")).toBe("true");
  });

  it("「?」で三麻のルールの説明を開く", () => {
    render(
      <TableFormatCard settingsStore={storeWith({ tableFormat: "sanma" })} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "sanma.help.open" }));

    expect(screen.getByRole("dialog")).toBeDefined();
    expect(screen.getByText("sanma.help.items.tsumoLoss.title")).toBeDefined();
  });
});
