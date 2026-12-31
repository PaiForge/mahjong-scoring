import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import {
  PRACTICE_SLUG,
  type PracticeMenuSlug,
} from "@mahjong-scoring/features/practice-menu-types";

import { useTableModeStore } from "@/app/_hooks/use-table-mode";
import { useAuth as mockUseAuth } from "@/test/auth-context-mock";
import { setPathname } from "@/test/navigation-mock";

import { TableModeStartCta } from "./table-mode-start-cta";

vi.mock("next-intl", async () => await import("@/test/intl-mock"));
vi.mock("next/navigation", async () => await import("@/test/navigation-mock"));
vi.mock(
  "@/app/_contexts/auth-context",
  async () => await import("@/test/auth-context-mock"),
);

const LABELS = {
  challenge: "チャレンジ",
  challengeHint: "",
  orDivider: "または",
  training: "トレーニング",
  trainingHint: "",
};

/** 2 つの開始ボタンの行き先の `table` */
function tablesOf(slug: PracticeMenuSlug): readonly (string | null)[] {
  render(<TableModeStartCta slug={slug} labels={LABELS} />);
  return ["チャレンジ", "トレーニング"].map((name) => {
    const href = screen.getByRole("link", { name }).getAttribute("href") ?? "";
    return new URL(href, "https://example.test").searchParams.get("table");
  });
}

describe("TableModeStartCta", () => {
  beforeEach(() => {
    setPathname("/practice/han-count");
    mockUseAuth.mockReturnValue({ user: { id: "u1" }, isLoading: false });
    useTableModeStore.setState({
      tableFormat: "sanma",
      sanmaRule: "mahjongSoul",
    });
  });

  it("三麻のモードでは、選んでいるルールの三麻で始める", () => {
    expect(tablesOf(PRACTICE_SLUG.hanCount)).toEqual([
      "sanma-mahjong-soul",
      "sanma-mahjong-soul",
    ]);
  });

  it("四麻のモードでは四麻で始める", () => {
    useTableModeStore.setState({ tableFormat: "yonma" });
    expect(tablesOf(PRACTICE_SLUG.hanCount)).toEqual([null, null]);
  });

  it("未ログインなら、端末に三麻が残っていても四麻で始める", () => {
    mockUseAuth.mockReturnValue({ user: undefined, isLoading: false });
    expect(tablesOf(PRACTICE_SLUG.hanCount)).toEqual([null, null]);
  });

  it("三麻に対応していない練習は、三麻のモードでも四麻で始める", () => {
    expect(tablesOf(PRACTICE_SLUG.scoreTable)).toEqual([null, null]);
  });
});
