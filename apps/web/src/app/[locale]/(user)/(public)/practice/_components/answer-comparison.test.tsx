import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AnswerComparison } from "./answer-comparison";

vi.mock("next-intl", async () => await import("@/test/intl-mock"));

describe("AnswerComparison の正解の内訳", () => {
  it("内訳を渡さなければ正解の行は押せない", () => {
    render(
      <AnswerComparison
        translationNamespace="totalFu"
        outcome="incorrect"
        correct="40符"
        user="30符"
      />,
    );

    expect(screen.queryByRole("button")).toBeNull();
  });

  it("正解の行を押すと行の下に内訳を開閉する（既定で閉じる）", () => {
    render(
      <AnswerComparison
        translationNamespace="totalFu"
        outcome="incorrect"
        correct="40符"
        user="30符"
        correctBreakdown={<p>副底 20符</p>}
      />,
    );

    const row = screen.getByRole("button", { name: /correctAnswer.*40符/ });
    expect(row.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("副底 20符")).toBeNull();

    fireEvent.click(row);
    expect(row.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("副底 20符")).toBeDefined();

    fireEvent.click(row);
    expect(screen.queryByText("副底 20符")).toBeNull();
  });
});
