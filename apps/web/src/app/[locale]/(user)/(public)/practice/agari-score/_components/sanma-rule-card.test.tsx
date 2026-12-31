import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { useTableModeStore } from "@/app/_hooks/use-table-mode";

import { SanmaRuleCard } from "./sanma-rule-card";

vi.mock("next-intl", async () => await import("@/test/intl-mock"));
vi.mock("use-intl", async () => await import("@/test/intl-mock"));
vi.mock(
  "@/app/_contexts/auth-context",
  async () => await import("@/test/auth-context-mock"),
);

describe("SanmaRuleCard", () => {
  beforeEach(() => {
    useTableModeStore.setState(useTableModeStore.getInitialState(), true);
  });

  it("選んでいるルールを示し、選び直すとアプリ全体の三麻のルールを変える", () => {
    render(<SanmaRuleCard sanmaRule="tenhou" />);

    expect(
      screen
        .getByRole("button", { name: "sanma.rules.tenhou" })
        .getAttribute("aria-pressed"),
    ).toBe("true");

    fireEvent.click(
      screen.getByRole("button", { name: "sanma.rules.mahjongSoul" }),
    );
    expect(useTableModeStore.getState().sanmaRule).toBe("mahjongSoul");
  });

  it("「?」で三麻のルールの説明を開く", () => {
    render(<SanmaRuleCard sanmaRule="tenhou" />);

    fireEvent.click(screen.getByRole("button", { name: "sanma.help.open" }));

    expect(screen.getByRole("dialog")).toBeDefined();
    expect(screen.getByText("sanma.help.items.tsumoLoss.title")).toBeDefined();
  });
});
