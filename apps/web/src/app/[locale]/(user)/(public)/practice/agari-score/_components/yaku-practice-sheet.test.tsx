import { afterEach, expect, it, vi } from "vitest";
import { screen, fireEvent, waitFor, within } from "@testing-library/react";
import { render } from "@/test/tile-image-render";
import { YakuPracticeContext } from "@mahjong-scoring/features/practice/use-yaku-practice";
import {
  agariInput,
  suuankouTankiAgariPayload,
} from "@mahjong-scoring/features/problem-facets/test-fixtures";
import { useState } from "react";
import { YakuPracticeHost, YakuPracticeSheet } from "./yaku-practice-sheet";
import { YakuCheatsheetModal } from "./yaku-cheatsheet-modal";
import { source } from "../../_hooks/use-practice-quota";

vi.mock(
  "next-intl",
  async () => await import("../../_lib/yaku-names-intl-mock"),
);
vi.mock("use-intl", async () => await import("@/test/intl-mock"));
vi.mock("../../_hooks/use-practice-quota", () => ({
  refreshAgariQuota: vi.fn(),
  source: { peek: vi.fn(), ask: vi.fn() },
}));
afterEach(() => vi.unstubAllGlobals());
it("早見表から最終の1問を開き、残り0でも解説と戻る操作を残す", async () => {
  const quota = {
    remaining: 1,
    limit: 5,
    signedIn: true,
    allowed: true,
    benefits: [],
  };
  vi.mocked(source.peek)
    .mockResolvedValueOnce(quota)
    .mockResolvedValue({ ...quota, allowed: false, remaining: 0 });
  vi.mocked(source.ask).mockResolvedValue({
    kind: "answer",
    answer: { ...quota, remaining: 0 },
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json([agariInput(suuankouTankiAgariPayload())])),
  );
  const close = vi.fn();
  vi.stubGlobal("scrollTo", vi.fn());
  function Origin() {
    const [open, setOpen] = useState(true);
    return (
      <YakuPracticeHost>
        <p>元の解説</p>
        <YakuPracticeContext.Provider
          value={{
            Sheet: YakuPracticeSheet,
            mode: {
              requireYaku: true,
              requireHanFu: true,
              exactHan: true,
              requireFuForMangan: true,
            },
          }}
        >
          <YakuCheatsheetModal
            isOpen={open}
            onClose={() => {
              setOpen(false);
              close();
            }}
            focusedYakuName="四暗刻"
            markedYakuNames={["四暗刻"]}
          />
        </YakuPracticeContext.Provider>
      </YakuPracticeHost>
    );
  }
  render(<Origin />);
  fireEvent.click(await screen.findByRole("button", { name: "start" }));
  const reveal = await screen.findByRole("button", { name: "reveal" });
  expect(reveal.closest('[role="dialog"]')).toBeNull();
  expect(screen.getByText("元の解説").closest("[hidden]")).toBeTruthy();
  expect(close).toHaveBeenCalledTimes(1);
  fireEvent.click(reveal);
  await waitFor(() => expect(screen.getByText("exhausted")).toBeDefined());
  expect(screen.getByText("result")).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "back" }));
  expect(close).toHaveBeenCalledTimes(1);
  await waitFor(() =>
    expect(screen.getByText("元の解説").closest("[hidden]")).toBeNull(),
  );
  await waitFor(() => expect(window.scrollTo).toHaveBeenCalled());
  expect(source.ask).toHaveBeenCalledTimes(1);
});

vi.mock("next/navigation", async () => await import("@/test/navigation-mock"));
vi.mock(
  "@/app/_contexts/auth-context",
  async () => await import("@/test/auth-context-mock"),
);
const record = vi.fn(async () => ({ success: true }));
vi.mock("../../../daily-problem/_actions/record-daily-problem-answer", () => ({
  recordDailyProblemAnswerAction: record,
}));
it("本日の問題の翻数内訳から同じ回答設定で練習し、途中で戻っても当日の解答は1件だけ", async () => {
  const { DailyProblemBoard } =
    await import("../../../daily-problem/_components/daily-problem-board");
  const { otherEligibleAgariPayload } =
    await import("@/lib/daily-problem/test-payloads");
  const { useAgariScoreSettingsStore } =
    await import("../_hooks/use-agari-score-settings-store");
  useAgariScoreSettingsStore.setState({
    requireHanFu: true,
    requireYaku: true,
    exactHan: true,
  });
  const quota = {
    remaining: 3,
    limit: 5,
    signedIn: true,
    allowed: true,
    benefits: [],
  };
  vi.mocked(source.peek).mockResolvedValue(quota);
  vi.mocked(source.ask).mockResolvedValue({
    kind: "answer",
    answer: { ...quota, remaining: 2 },
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json([
        agariInput({ ...otherEligibleAgariPayload(), doraMarkers: [32] }),
      ]),
    ),
  );
  vi.stubGlobal("scrollTo", vi.fn());
  render(
    <YakuPracticeHost>
      <DailyProblemBoard
        userId="alice"
        payload={otherEligibleAgariPayload()}
        day="2026-11-17"
        practiceCard={<div />}
        homeTarget={{ href: "/", crossLocale: false }}
      />
    </YakuPracticeHost>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "revealButton" }));
  fireEvent.click(
    screen.getByRole("button", { name: "3form.options.hanSuffix" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "役牌 白" }));
  fireEvent.click(await screen.findByRole("button", { name: "start" }));
  await screen.findByRole("button", { name: "reveal" });
  const form = screen
    .getByRole("button", { name: "form.buttons.answer" })
    .closest("form")!;
  for (const label of ["yaku", "han", "fu"]) {
    expect(within(form).getByText("form.labels." + label)).toBeTruthy();
  }
  fireEvent.click(screen.getByRole("button", { name: "back" }));
  await screen.findByRole("button", { name: "役牌 白" });
  await waitFor(() => expect(window.scrollTo).toHaveBeenCalled());
  expect(record).toHaveBeenCalledTimes(1);
});
