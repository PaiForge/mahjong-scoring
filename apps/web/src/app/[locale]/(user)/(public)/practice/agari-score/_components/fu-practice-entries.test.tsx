import { afterEach, expect, it, vi } from "vitest";
import { screen, fireEvent, waitFor } from "@testing-library/react";
import { render } from "@/test/tile-image-render";
import { YakuPracticeContext } from "@mahjong-scoring/features/practice/use-yaku-practice";
import {
  agariInput,
  kiriageOnlyWithRenfonpaiAgariPayload,
} from "@mahjong-scoring/features/problem-facets/test-fixtures";
import { YakuPracticeHost, YakuPracticeSheet } from "./yaku-practice-sheet";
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
function renderEntries(question: Parameters<typeof FuPracticeEntries>[0]) {
  return render(
    <YakuPracticeHost>
      <p>元の解説</p>
      <YakuPracticeContext.Provider value={{ Sheet: YakuPracticeSheet, mode }}>
        <FuPracticeEntries {...question} />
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
  const starts = await screen.findAllByRole("button", { name: "start" });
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
  expect(screen.queryByRole("button", { name: "start" })).toBeNull();
  expect(queries).toEqual([]);
});

it("練習の受け皿が無い答え合わせ（結果ページなど）では何も出さない", () => {
  const { container } = render(<FuPracticeEntries question={original} />);
  expect(container.textContent).toBe("");
});
