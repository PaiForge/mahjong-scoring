import { expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { generateYakuNonExample, mulberry32 } from "@mahjong-scoring/core";
import { YakuContrastNote } from "./yaku-contrast-note";

vi.mock("use-intl", async () => await import("@/test/intl-mock"));

function nonExample() {
  const question = generateYakuNonExample("Tanyao", {
    ruleConfig: {},
    rng: mulberry32(1),
  });
  if (!question) throw new Error("generation failed");
  return question;
}

it("対照役の練習では、付かないこと・付く和了牌・役の条件を出す", () => {
  render(
    <YakuContrastNote
      topic={{ kind: "yaku", name: "断么九" }}
      question={nonExample()}
    />,
  );
  const note = screen.getByRole("note");
  expect(note.textContent).toContain("contrast.absent");
  expect(note.textContent).toContain("contrast.otherHolds");
  expect(note.textContent).toContain("contrast.conditions.Tanyao");
});

it("対照役でない題材では何も出さない", () => {
  const { container } = render(
    <YakuContrastNote
      topic={{ kind: "yaku", name: "対々和" }}
      question={nonExample()}
    />,
  );
  expect(container.innerHTML).toBe("");
});
