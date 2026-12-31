import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { useTableModeStore } from "@/app/_hooks/use-table-mode";
import { useAuth as mockUseAuth } from "@/test/auth-context-mock";
import { routerPush, setPathname } from "@/test/navigation-mock";

import { TenpaiScoreSetupForm } from "../../tenpai-score/_components/tenpai-score-setup-form";
import { ScoreSetupForm } from "./score-setup-form";

vi.mock("next-intl", async () => await import("@/test/intl-mock"));
vi.mock("use-intl", async () => await import("@/test/intl-mock"));
vi.mock("next/navigation", async () => await import("@/test/navigation-mock"));
vi.mock(
  "@/app/_contexts/auth-context",
  async () => await import("@/test/auth-context-mock"),
);

/** 「開始する」を押して開いた URL の `table` */
function startedTable(): string | null {
  fireEvent.click(screen.getByRole("button", { name: "setup.start" }));
  const href = String(routerPush.mock.lastCall?.[0]);
  return new URL(href, "https://example.test").searchParams.get("table");
}

describe("ScoreSetupForm の対局の形式", () => {
  beforeEach(() => {
    routerPush.mockClear();
    setPathname("/practice/agari-score");
    mockUseAuth.mockReturnValue({
      user: { id: "u1" },
      isLoading: false,
      isProfileLoading: false,
    });
    useTableModeStore.setState({
      tableFormat: "sanma",
      sanmaRule: "mahjongSoul",
    });
  });

  it("三麻のモードでは、三麻のルールを出し、選んだルールの三麻で始める", () => {
    render(<ScoreSetupForm />);

    expect(screen.getByText("sanma.ruleLabel")).toBeDefined();
    expect(startedTable()).toBe("sanma-mahjong-soul");
  });

  it("四麻のモードでは、三麻の項目を出さず、URL にも載せない", () => {
    useTableModeStore.setState({ tableFormat: "yonma" });
    render(<ScoreSetupForm />);

    expect(screen.queryByText("sanma.ruleLabel")).toBeNull();
    expect(startedTable()).toBeNull();
  });

  it("三麻に対応していない聴牌形は、三麻のモードでも四麻で始める", () => {
    render(<TenpaiScoreSetupForm />);

    expect(screen.queryByText("sanma.ruleLabel")).toBeNull();
    expect(startedTable()).toBeNull();
  });
});
