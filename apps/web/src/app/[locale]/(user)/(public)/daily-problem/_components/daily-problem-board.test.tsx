import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
// 牌を描くので TileImageProvider で包む render を使う
import { render } from "@/test/tile-image-render";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_RULE_SETTINGS, SCORING_VERSION } from "@mahjong-scoring/core";
import { useDisplaySettingsStore } from "@/app/_hooks/use-display-settings-store";
import { useAgariScoreSettingsStore } from "@/app/[locale]/(user)/(public)/practice/agari-score/_hooks/use-agari-score-settings-store";
import {
  eligibleAgariPayload,
  eligibleSanmaAgariPayload,
} from "@/lib/daily-problem/test-payloads";
import { useTableModeStore } from "@/app/_hooks/use-table-mode";
import { useAuth as mockUseAuth } from "@/test/auth-context-mock";

const { mockRecord, mockPeek } = vi.hoisted(() => ({
  mockRecord: vi.fn(),
  mockPeek: vi.fn(),
}));

vi.mock("next-intl", async () => await import("@/test/intl-mock"));
// 面子分解（features の共有フック）は use-intl から辞書を読む
vi.mock("use-intl", async () => await import("@/test/intl-mock"));
vi.mock("next/navigation", async () => await import("@/test/navigation-mock"));
vi.mock(
  "@/app/_contexts/auth-context",
  async () => await import("@/test/auth-context-mock"),
);
vi.mock("../_actions/record-daily-problem-answer", () => ({
  recordDailyProblemAnswerAction: mockRecord,
}));
vi.mock(
  "@/app/[locale]/(user)/(public)/practice/_actions/begin-practice-question",
  () => ({ peekPracticeQuota: mockPeek }),
);

const { DailyProblemBoard } = await import("./daily-problem-board");
const { DailyProblemAnswerSettings, DailyProblemAnswerSettingsProvider } =
  await import("./daily-problem-answer-settings");
const { PageTitle } =
  await import("@/app/[locale]/(user)/_components/page-title");

const DAY = "2026-11-17";

const TARGETS = {
  practiceCard: <div data-testid="practice-card" />,
  homeTarget: { href: "/", crossLocale: false },
} as const;

/** ページと同じく、見出し（右に回答する項目の切り替え）と盤面を Provider で包む */
function page(day: string, initialAnswer?: { readonly isCorrect: boolean }) {
  return (
    <DailyProblemAnswerSettingsProvider key={day}>
      <PageTitle action={<DailyProblemAnswerSettings />}>title</PageTitle>
      <DailyProblemBoard
        userId="alice"
        payload={eligibleAgariPayload()}
        day={day}
        initialAnswer={initialAnswer}
        {...TARGETS}
      />
    </DailyProblemAnswerSettingsProvider>
  );
}

async function show(initialAnswer?: { readonly isCorrect: boolean }) {
  const view = render(page(DAY, initialAnswer));
  await screen.findByRole("button", { name: "revealButton" });
  return view;
}

beforeEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
  mockRecord.mockResolvedValue({ success: true });
  mockPeek.mockResolvedValue({
    success: true,
    allowed: true,
    remaining: 3,
    limit: 5,
    signedIn: true,
    benefits: [],
  });
  useDisplaySettingsStore.setState({ scoreInput: "select" });
  useTableModeStore.setState({ tableFormat: "yonma", sanmaRule: "tenhou" });
  useAgariScoreSettingsStore.setState({
    requireYaku: false,
    requireHanFu: false,
    exactHan: false,
    requireFuForMangan: false,
  });
});

describe("DailyProblemBoard", () => {
  it("starts a fresh attempt when the day changes", async () => {
    const view = await show();
    fireEvent.click(screen.getByRole("button", { name: "revealButton" }));
    await waitFor(() => expect(mockRecord).toHaveBeenCalledTimes(1));
    view.rerender(page("2026-11-18"));
    await screen.findByRole("button", { name: "revealButton" });
    expect(screen.queryByText("more.title")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "revealButton" }));
    await waitFor(() =>
      expect(mockRecord).toHaveBeenLastCalledWith({
        day: "2026-11-18",
        tableFormat: "yonma",
        isCorrect: false,
        userId: "alice",
        detail: expect.objectContaining({ outcome: "gaveUp" }),
      }),
    );
  });
  it("shows a reload action instead of retrying an expired answer", async () => {
    mockRecord.mockResolvedValue({ error: "staleDay" });
    await show();
    fireEvent.click(screen.getByRole("button", { name: "revealButton" }));
    await screen.findByText("save.staleDay");
    expect(screen.getByRole("button", { name: "board.reload" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "save.retry" })).toBeNull();
  });
  it("最初は出題文と回答フォームを出し、記録も「もっと解く」もまだ出さない", async () => {
    await show();

    expect(screen.getByText("board.questionPrompt")).toBeTruthy();
    expect(screen.queryByText("more.title")).toBeNull();
    expect(mockRecord).not.toHaveBeenCalled();
  });

  it("回答欄は和了形の点数計算の設定に揃え、既定では点数だけを問う", async () => {
    await show();

    expect(screen.getByText("form.labels.koTsumoScore")).toBeTruthy();
    expect(screen.queryByText("form.labels.han")).toBeNull();
    expect(screen.queryByText("form.labels.fu")).toBeNull();
  });

  it("和了形の点数計算で翻数と符も答える設定なら、翻数と符の欄も出す", async () => {
    useAgariScoreSettingsStore.setState({ requireHanFu: true });
    await show();

    expect(screen.getByText("form.labels.han")).toBeTruthy();
    expect(screen.getByText("form.labels.fu")).toBeTruthy();
  });

  it("解答前に見出しの右から翻数と符を答える設定にすると、その問題から欄が増え、その答え方で記録する", async () => {
    await show();
    expect(screen.queryByText("form.labels.han")).toBeNull();

    fireEvent.click(screen.getByLabelText("answerSettings.label"));
    const toggles = within(screen.getByRole("dialog")).getAllByRole("checkbox");
    // 役の次の 2 つ目が「翻数と符も回答する」
    fireEvent.click(toggles[1]!);

    expect(useAgariScoreSettingsStore.getState().requireHanFu).toBe(true);
    expect(screen.getByText("form.labels.han")).toBeTruthy();
    expect(screen.getByText("form.labels.fu")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "revealButton" }));
    await waitFor(() => expect(mockRecord).toHaveBeenCalledTimes(1));
    expect(mockRecord.mock.calls[0]![0].detail.mode).toMatchObject({
      requireHanFu: true,
    });
  });

  it("答え合わせを出したら、回答する項目の切り替えは見出しから外す", async () => {
    await show();
    expect(screen.getByLabelText("answerSettings.label")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "revealButton" }));
    await screen.findByText("more.title");

    expect(screen.queryByLabelText("answerSettings.label")).toBeNull();
    expect(
      screen.getByRole("heading", { level: 1, name: "title" }),
    ).toBeTruthy();
  });

  it("「わからない」は不正解として 1 回だけ記録し、答え合わせと「もっと解く」を出す", async () => {
    await show();

    fireEvent.click(screen.getByRole("button", { name: "revealButton" }));

    await waitFor(() => expect(mockRecord).toHaveBeenCalledTimes(1));
    // 解答した瞬間の条件（回答モード・ルール設定・入力方式）を詳細として送る。
    // このテストは select 入力に固定している（beforeEach）
    expect(mockRecord).toHaveBeenCalledWith({
      day: DAY,
      tableFormat: "yonma",
      isCorrect: false,
      userId: "alice",
      detail: {
        v: 1,
        outcome: "gaveUp",
        mode: {
          requireYaku: false,
          requireHanFu: false,
          exactHan: false,
          requireFuForMangan: false,
        },
        client: {
          scoringVersion: SCORING_VERSION,
          ruleSettings: DEFAULT_RULE_SETTINGS,
          scoreInput: "select",
          koTsumoInput: "combined",
        },
      },
    });
    expect(screen.getByText("result.headers.correct")).toBeTruthy();
    expect(screen.getByText("more.title")).toBeTruthy();
    expect(screen.getByTestId("practice-card")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "more.home" }).getAttribute("href"),
    ).toBe("/");
  });

  it("問題の報告のボタンは回答中は出さず、答え合わせを出してから出す", async () => {
    mockUseAuth.mockReturnValue({ user: { id: "alice" }, isLoading: false });
    try {
      await show();
      // 辞書のモックはキーをそのまま返す（problemReport.button → "button"）
      expect(screen.queryByRole("button", { name: "button" })).toBeNull();

      fireEvent.click(screen.getByRole("button", { name: "revealButton" }));

      expect(
        await screen.findByRole("button", { name: "button" }),
      ).toBeTruthy();
    } finally {
      mockUseAuth.mockReset();
    }
  });

  it("解答済みでも注記を足さず、同じ盤面をもう一度解ける", async () => {
    await show({ isCorrect: true });

    expect(screen.getByText("board.questionPrompt")).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("記録できたときは記録の状態を出さない", async () => {
    await show();

    fireEvent.click(screen.getByRole("button", { name: "revealButton" }));

    await waitFor(() => expect(mockRecord).toHaveBeenCalledTimes(1));
    expect(screen.getByText("result.headers.correct")).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("切り替え中のサーバーが詳細の版を知らないときは預かりを残し、同じ内容を送り直せる", async () => {
    mockRecord.mockResolvedValue({ error: "unsupportedDetail" });
    await show();

    fireEvent.click(screen.getByRole("button", { name: "revealButton" }));

    await screen.findByText("save.failed");
    mockRecord.mockResolvedValue({ success: true });
    fireEvent.click(screen.getByRole("button", { name: "save.retry" }));
    await waitFor(() => expect(mockRecord).toHaveBeenCalledTimes(2));
    expect(mockRecord.mock.calls[1]).toEqual(mockRecord.mock.calls[0]);
    await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
  });

  it("詳細の形が不正と返されたら、送り直しを出さずに記録されないことを知らせる", async () => {
    mockRecord.mockResolvedValue({ error: "invalidDetail" });
    await show();

    fireEvent.click(screen.getByRole("button", { name: "revealButton" }));

    await screen.findByText("save.invalidDetail");
    expect(screen.queryByRole("button", { name: "save.retry" })).toBeNull();
    expect(
      localStorage.getItem(`daily-problem-answer:alice:${DAY}`),
    ).toBeNull();
  });

  describe("三麻の盤面", () => {
    function sanmaPage() {
      return (
        <DailyProblemAnswerSettingsProvider>
          <PageTitle action={<DailyProblemAnswerSettings />}>title</PageTitle>
          <DailyProblemBoard
            userId="alice"
            payload={eligibleSanmaAgariPayload()}
            day={DAY}
            {...TARGETS}
          />
        </DailyProblemAnswerSettingsProvider>
      );
    }

    it.each(["yonma", "sanma"] as const)(
      "端末のモードが %s でも三麻の問題として出し、保存した三麻のルールを添えて三麻へ記録する",
      async (tableFormat) => {
        useTableModeStore.setState({ tableFormat, sanmaRule: "mahjongSoul" });
        render(sanmaPage());
        await screen.findByRole("button", { name: "revealButton" });
        expect(screen.getByText("sanma.badge")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "revealButton" }));

        await waitFor(() => expect(mockRecord).toHaveBeenCalledTimes(1));
        expect(mockRecord).toHaveBeenCalledWith(
          expect.objectContaining({
            day: DAY,
            tableFormat: "sanma",
            detail: expect.objectContaining({
              client: expect.objectContaining({ sanmaRule: "mahjongSoul" }),
            }),
          }),
        );
      },
    );

    it("保存に失敗した解答は、四麻とは別の預かりに残す", async () => {
      mockRecord.mockResolvedValue({ error: "recordFailed" });
      render(sanmaPage());
      await screen.findByRole("button", { name: "revealButton" });

      fireEvent.click(screen.getByRole("button", { name: "revealButton" }));

      await screen.findByText("save.failed");
      expect(
        localStorage.getItem(`daily-problem-answer:alice:sanma:${DAY}`),
      ).not.toBeNull();
      expect(
        localStorage.getItem(`daily-problem-answer:alice:${DAY}`),
      ).toBeNull();
    });
  });

  it("記録の失敗は答え合わせを止めない", async () => {
    mockRecord.mockRejectedValue(new Error("offline"));
    await show();

    fireEvent.click(screen.getByRole("button", { name: "revealButton" }));

    expect(screen.getByText("result.headers.correct")).toBeTruthy();
    await screen.findByText("save.failed");
    mockRecord.mockResolvedValue({ success: true });
    fireEvent.click(screen.getByRole("button", { name: "save.retry" }));
    await waitFor(() => expect(screen.queryByText("save.failed")).toBeNull());
    expect(mockRecord.mock.calls.map(([value]) => value.isCorrect)).toEqual([
      false,
      false,
    ]);
  });
});
