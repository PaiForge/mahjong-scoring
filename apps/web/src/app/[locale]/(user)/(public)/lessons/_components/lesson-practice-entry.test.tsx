import { afterEach, expect, it, vi } from "vitest";
import { screen, fireEvent, waitFor } from "@testing-library/react";
import { render } from "@/test/tile-image-render";
import {
  agariInput,
  kiriageOnlyWithRenfonpaiAgariPayload,
} from "@mahjong-scoring/features/problem-facets/test-fixtures";
import { YakuPracticeHost } from "@/app/[locale]/(user)/(public)/practice/agari-score/_components/yaku-practice-sheet";
import { SIGNED_IN_QUOTA as quota } from "@/app/[locale]/(user)/(public)/practice/_hooks/practice-quota-mock";
import { source } from "@/app/[locale]/(user)/(public)/practice/_hooks/use-practice-quota";
import { LessonPracticeEntry } from "./lesson-practice-entry";

vi.mock(
  "next-intl",
  async () =>
    await import("@/app/[locale]/(user)/(public)/practice/_lib/yaku-names-intl-mock"),
);
vi.mock("use-intl", async () => await import("@/test/intl-mock"));
vi.mock(
  "@/app/[locale]/(user)/(public)/practice/_hooks/use-practice-quota",
  async () =>
    await import("@/app/[locale]/(user)/(public)/practice/_hooks/practice-quota-mock"),
);
afterEach(() => vi.unstubAllGlobals());

function renderEntry(onReturn?: () => void) {
  return render(
    <YakuPracticeHost onReturn={onReturn}>
      <p>レッスンの本文</p>
      <LessonPracticeEntry
        slug="machi-fu"
        fallback={<p>従来のボタン</p>}
        pending={<p>読み込み中</p>}
      />
    </YakuPracticeHost>,
  );
}

it("候補があれば章の条件で入口を出し、押すまで無料枠を使わず、始めるとレッスンを隠して盤面に替える", async () => {
  vi.mocked(source.peek).mockResolvedValue(quota);
  vi.mocked(source.ask).mockResolvedValue({
    kind: "answer",
    answer: { ...quota, remaining: 2 },
  });
  vi.stubGlobal("scrollTo", vi.fn());
  const fetched = vi.fn(async (_url: string, _init: { body: string }) =>
    Response.json([agariInput(kiriageOnlyWithRenfonpaiAgariPayload())]),
  );
  vi.stubGlobal("fetch", fetched);
  const onReturn = vi.fn();
  renderEntry(onReturn);
  expect(screen.getByText("読み込み中")).toBeDefined();
  const start = await screen.findByRole("button", { name: "start" });
  expect(screen.queryByText("従来のボタン")).toBeNull();
  expect(JSON.parse(fetched.mock.calls[0]![1].body)).toMatchObject({
    lesson: "machi-fu",
  });
  expect(source.ask).not.toHaveBeenCalled();
  fireEvent.click(start);
  await waitFor(() =>
    expect(screen.getByText("レッスンの本文").closest("[hidden]")).toBeTruthy(),
  );
  expect(source.ask).toHaveBeenCalledTimes(1);
  expect(onReturn).not.toHaveBeenCalled();
  fireEvent.click(await screen.findByRole("button", { name: "backToLesson" }));
  await waitFor(() =>
    expect(screen.getByText("レッスンの本文").closest("[hidden]")).toBeNull(),
  );
  expect(onReturn).toHaveBeenCalledTimes(1);
});

it("候補が無いときは従来のボタンに替える", async () => {
  vi.mocked(source.peek).mockResolvedValue(quota);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json([])),
  );
  renderEntry();
  expect(await screen.findByText("従来のボタン")).toBeDefined();
  expect(screen.queryByRole("button", { name: "start" })).toBeNull();
});

it("取得に失敗しても、再試行ではなく従来のボタンを出してレッスンを読める", async () => {
  vi.mocked(source.peek).mockResolvedValue(quota);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status: 500 })),
  );
  renderEntry();
  expect(await screen.findByText("従来のボタン")).toBeDefined();
  expect(screen.queryByRole("button", { name: "retry" })).toBeNull();
  expect(screen.getByText("レッスンの本文")).toBeDefined();
});
