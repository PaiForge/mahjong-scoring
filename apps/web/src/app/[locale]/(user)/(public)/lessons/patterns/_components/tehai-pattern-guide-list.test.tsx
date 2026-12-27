import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  TEHAI_PATTERN_GUIDES,
  tehaiPatternGuideHref,
} from "@mahjong-scoring/features/tehai-patterns/guides";

import { TehaiPatternGuideList } from "./tehai-pattern-guide-list";

vi.mock("next-intl/server", async () => await import("@/test/intl-mock"));

describe("TehaiPatternGuideList", () => {
  it("lists every guide as a table-of-contents section without completion marks", async () => {
    const { container } = render(await TehaiPatternGuideList({ locale: "ja" }));
    expect(screen.getByRole("heading", { level: 2 })).toBeTruthy();
    expect(screen.getByTestId("curriculum-section-bullet")).toBeTruthy();
    const rows = screen.getAllByRole("listitem");
    expect(
      rows.map((row) => within(row).getByRole("link").getAttribute("href")),
    ).toEqual(TEHAI_PATTERN_GUIDES.map((g) => tehaiPatternGuideHref(g.key)));
    expect(container.querySelector("#patterns")).not.toBeNull();
    expect(screen.queryByTestId("curriculum-achieved-mark")).toBeNull();
  });

  it("renders nothing in a locale without published guides", async () => {
    expect(await TehaiPatternGuideList({ locale: "en" })).toBeUndefined();
  });
});
