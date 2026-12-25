import { afterEach, expect, it, vi } from "vitest";
import { screen, fireEvent, waitFor } from "@testing-library/react";
import { render } from "@/test/tile-image-render";
import { YakuPracticeContext } from "@mahjong-scoring/features/practice/use-yaku-practice";
import {
  agariInput,
  kiriageOnlyWithRenfonpaiAgariPayload,
} from "@mahjong-scoring/features/problem-facets/test-fixtures";
import { PracticeEntryRows } from "./practice-entry-rows";
import { YakuPracticeHost } from "./yaku-practice-sheet";
import { FuPracticeEntries } from "@mahjong-scoring/features/practice/use-yaku-practice";
import {
  practiceCandidates,
  questionIdentity,
} from "@mahjong-scoring/features/practice/yaku-practice";
import { DEFAULT_RULE_SETTINGS } from "@mahjong-scoring/core";

const original = practiceCandidates(
  [agariInput({ ...kiriageOnlyWithRenfonpaiAgariPayload(), doraMarkers: [1] })],
  { machi: "Kanchan" },
  DEFAULT_RULE_SETTINGS,
  [],
)[0]!;
import { source } from "../../_hooks/use-practice-quota";

vi.mock(
  "next-intl",
  async () => await import("../../_lib/yaku-names-intl-mock"),
);
vi.mock("use-intl", async () => await import("@/test/intl-mock"));
vi.mock("next/navigation", async () => await import("@/test/navigation-mock"));
vi.mock("../../_hooks/use-practice-quota", () => ({
  refreshAgariQuota: vi.fn(),
  source: { peek: vi.fn(), ask: vi.fn() },
}));
afterEach(() => vi.unstubAllGlobals());

const mode = {
  requireYaku: true,
  requireHanFu: true,
  exactHan: true,
  requireFuForMangan: true,
};
const quota = {
  remaining: 3,
  limit: 5,
  signedIn: true,
  allowed: true,
  benefits: [],
};
/** 条件ごとの要求の本文（`excluded` を除く）を記録し、3 翻 50 符の嵌張ロンを返す */
function stubCandidates() {
  const queries: unknown[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init: { body: string }) => {
      const { excluded, ...query } = JSON.parse(init.body);
      expect(excluded).toEqual([questionIdentity(original)]);
      queries.push(query);
      return Response.json([
        agariInput(kiriageOnlyWithRenfonpaiAgariPayload()),
      ]);
    }),
  );
  return queries;
}
function renderEntries(
  question: Pick<Parameters<typeof FuPracticeEntries>[0], "question">,
) {
  return render(
    <YakuPracticeHost>
      <p>元の解説</p>
      <YakuPracticeContext.Provider value={{ mode }}>
        <FuPracticeEntries {...question} Rows={PracticeEntryRows} />
      </YakuPracticeContext.Provider>
    </YakuPracticeHost>,
  );
}

it("満貫未満で符の付く待ちの和了は、合計符と待ちの形の入口を出し、選んだ題材で練習を始める", async () => {
  vi.mocked(source.peek).mockResolvedValue(quota);
  vi.mocked(source.ask).mockResolvedValue({
    kind: "answer",
    answer: { ...quota, remaining: 2 },
  });
  vi.stubGlobal("scrollTo", vi.fn());
  const queries = stubCandidates();
  renderEntries({ question: original });
  const starts = await screen.findAllByRole("button", { name: "rows.start" });
  expect(starts).toHaveLength(2);
  expect(queries).toEqual(
    expect.arrayContaining([{ fu: 50 }, { machi: "Kanchan" }]),
  );
  fireEvent.click(starts[0]!);
  await waitFor(() =>
    expect(screen.getByText("元の解説").closest("[hidden]")).toBeTruthy(),
  );
  expect(source.ask).toHaveBeenCalledTimes(1);
});

it("満貫以上の和了と符の付かない待ちでは入口を出さず、候補も取りに行かない", async () => {
  vi.mocked(source.peek).mockResolvedValue(quota);
  const queries = stubCandidates();
  renderEntries({
    question: {
      ...original,
      answer: { ...original.answer, fu: 30, scoreLevel: "Mangan" },
      machiType: "Ryanmen",
    },
  });
  await waitFor(() => expect(screen.getByText("元の解説")).toBeDefined());
  expect(screen.queryByRole("button", { name: "rows.start" })).toBeNull();
  expect(queries).toEqual([]);
});

it("無料枠を使い切っていても行を残し、押すと盤面の代わりに案内を開いて元の解説へ戻れる", async () => {
  const spent = { ...quota, allowed: false, remaining: 0 };
  vi.mocked(source.peek).mockResolvedValue(spent);
  vi.mocked(source.ask).mockResolvedValue({ kind: "answer", answer: spent });
  vi.stubGlobal("scrollTo", vi.fn());
  stubCandidates();
  renderEntries({ question: original });
  const starts = await screen.findAllByRole("button", { name: "rows.start" });
  expect(starts).toHaveLength(2);
  expect(screen.queryByText("exhausted")).toBeNull();
  fireEvent.click(starts[0]!);
  // 会員には料金ページ、戻るリンクは元の解答へ
  expect(await screen.findByText("bodySignedIn")).toBeDefined();
  expect(screen.getByRole("link", { name: "planCta" })).toBeDefined();
  expect(screen.getByText("元の解説").closest("[hidden]")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "back" }));
  await waitFor(() =>
    expect(screen.getByText("元の解説").closest("[hidden]")).toBeNull(),
  );
  expect(screen.getAllByRole("button", { name: "rows.start" })).toHaveLength(2);
});

it("どちらの候補も取得できなければ断りを 1 回だけ出し、再試行で両方の行が出る", async () => {
  vi.mocked(source.peek).mockResolvedValue(quota);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new Error("offline");
    }),
  );
  renderEntries({ question: original });
  expect(await screen.findAllByText("rows.failed")).toHaveLength(1);
  expect(screen.queryByRole("button", { name: "rows.start" })).toBeNull();
  const queries = stubCandidates();
  fireEvent.click(screen.getByRole("button", { name: "rows.retry" }));
  expect(
    await screen.findAllByRole("button", { name: "rows.start" }),
  ).toHaveLength(2);
  expect(screen.queryByText("rows.failed")).toBeNull();
  expect(queries).toHaveLength(2);
});

it("練習の受け皿が無い答え合わせ（結果ページなど）では何も出さない", () => {
  const { container } = render(
    <FuPracticeEntries question={original} Rows={PracticeEntryRows} />,
  );
  expect(container.textContent).toBe("");
});
