import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ScoreTableExcerptDisclosure } from "./score-table-excerpt-disclosure";

vi.mock("next-intl", async () => await import("@/test/intl-mock"));
vi.mock("use-intl", async () => await import("@/test/intl-mock"));

const FOCUS = { role: "ko", winType: "ron", han: 2, fu: 40 } as const;

describe("ScoreTableExcerptDisclosure", () => {
  it("既定で閉じ、押すと行の下に点数表の抜粋を開閉する", () => {
    render(<ScoreTableExcerptDisclosure focus={FOCUS} />);

    const toggle = screen.getByRole("button", { name: "viewScoreTable" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("table")).toBeNull();

    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("table")).toBeDefined();
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(toggle);
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("抜粋の「点数表全体を見る」で点数表の全体をモーダルで開く", () => {
    render(<ScoreTableExcerptDisclosure focus={FOCUS} />);

    fireEvent.click(screen.getByRole("button", { name: "viewScoreTable" }));
    fireEvent.click(screen.getByText("viewFullScoreTable"));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getAllByRole("heading")[0]?.textContent).toBe(
      "pageTitle",
    );
  });
});
