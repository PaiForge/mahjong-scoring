import { afterEach, expect, it, vi } from "vitest";
import { screen, fireEvent, waitFor, within } from "@testing-library/react";
import { render } from "@/test/tile-image-render";
import { YakuPracticeContext } from "@mahjong-scoring/features/practice/use-yaku-practice";
import {
  agariInput,
  suuankouTankiAgariPayload,
} from "@mahjong-scoring/features/problem-facets/test-fixtures";
import { useState } from "react";
import { YakuPracticeHost } from "./yaku-practice-sheet";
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
  const start = await screen.findByRole("button", { name: "rows.start" });
  const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");
  fireEvent.click(start);
  const reveal = await screen.findByRole("button", { name: "reveal" });
  // 見出しではなく、盤面のある本文を画面の先頭へ送る
  const target = scrollIntoView.mock.contexts[0] as Element;
  expect(target.contains(reveal)).toBe(true);
  expect(target.querySelector("h1")).toBeNull();
  scrollIntoView.mockRestore();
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
  fireEvent.click(await screen.findByRole("button", { name: "rows.start" }));
  await screen.findByRole("button", { name: "reveal" });
  const form = screen
    .getByRole("button", { name: "form.buttons.answer" })
    .closest("form")!;
  for (const label of ["yaku", "han", "fu"]) {
    expect(within(form).getByText("form.labels." + label)).toBeTruthy();
  }
  // 練習の中の答え合わせでは、内訳にも役一覧にも別の練習の入口を出さない
  fireEvent.click(screen.getByRole("button", { name: "reveal" }));
  // 1 問で解き終えるので、同じ題材を続ける分の候補を取り終えるのを待つ
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
  for (const row of screen.getAllByRole("button", { expanded: false })) {
    fireEvent.click(row);
  }
  fireEvent.click(screen.getByRole("button", { name: "役牌 白" }));
  const dialog = await screen.findByRole("dialog");
  expect(screen.queryByRole("button", { name: "rows.start" })).toBeNull();
  // 入口は候補が届いてから出るので、候補を取りに行っていないことも見る
  expect(fetch).toHaveBeenCalledTimes(2);
  fireEvent.click(
    within(dialog).getAllByRole("button", { name: /close/i })[0]!,
  );
  fireEvent.click(screen.getByRole("button", { name: "back" }));
  await screen.findByRole("button", { name: "役牌 白" });
  await waitFor(() => expect(window.scrollTo).toHaveBeenCalled());
  expect(record).toHaveBeenCalledTimes(1);
});
