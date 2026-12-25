// @vitest-environment jsdom
import { renderHook, act, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { DEFAULT_RULE_SETTINGS } from "@mahjong-scoring/core";
import {
  agariInput,
  suuankouTankiAgariPayload,
} from "../problem-facets/test-fixtures";
import {
  isPracticeBlocked,
  resolvePracticeEntryList,
  useYakuPractice,
  type YakuPracticeLaunch,
} from "./use-yaku-practice";

afterEach(() => vi.unstubAllGlobals());
const mode = {
  requireYaku: true,
  requireHanFu: true,
  exactHan: true,
  requireFuForMangan: true,
};
function setup(
  left: number,
  onYakuAnswered?: Parameters<typeof useYakuPractice>[8],
) {
  const answer = (allowed: boolean) => ({
    allowed,
    remaining: left,
    limit: 5,
    signedIn: true,
    benefits: [],
  });
  const source = {
    peek: vi.fn(async () => answer(left > 0)),
    ask: vi.fn(async () => {
      const allowed = left > 0;
      if (allowed) left--;
      return { kind: "answer" as const, answer: answer(allowed) };
    }),
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json([
        agariInput(suuankouTankiAgariPayload()),
        ...[1, 2].map((tile) =>
          agariInput({ ...suuankouTankiAgariPayload(), doraMarkers: [tile] }),
        ),
      ]),
    ),
  );
  const { result } = renderHook(() =>
    useYakuPractice(
      { kind: "yaku", name: "四暗刻" },
      undefined,
      "",
      () => DEFAULT_RULE_SETTINGS,
      source,
      async () => {},
      mode,
      undefined,
      onYakuAnswered,
    ),
  );
  return { source, result };
}
/** 盤面が開いたはずの結果。断られていたらテストを落とす */
function started(launched: YakuPracticeLaunch | undefined) {
  if (!launched || isPracticeBlocked(launched)) throw new Error("開始失敗");
  return launched;
}
it("残り1問では開始の連打をまとめ、開示や完了では消費しない", async () => {
  const { source, result } = setup(1);
  await waitFor(() => expect(result.current.count).toBe(1));
  expect(source.ask).not.toHaveBeenCalled();
  await act(async () => {
    await Promise.all([result.current.next(), result.current.next()]);
  });
  expect(source.ask).toHaveBeenCalledWith("agari-score");
  expect(result.current.size).toBe(1);
  act(() => result.current.board.revealAnswer());
  await waitFor(() => expect(result.current.complete).toBe(true));
  expect(result.current.count).toBe(0);
  expect(source.ask).toHaveBeenCalledTimes(1);
});
it("使い切っていても入口の候補は用意し、押したら消費も出題もせず案内に渡す値を返す", async () => {
  const { source, result } = setup(0);
  await waitFor(() => expect(result.current.available).toBe(3));
  expect(result.current.count).toBe(0);
  const launched = await act(async () => result.current.launch());
  expect(launched).toEqual({
    topic: { kind: "yaku", name: "四暗刻" },
    limit: 5,
    signedIn: true,
  });
  expect(source.ask).toHaveBeenCalledTimes(1);
  expect(result.current.board.currentQuestion).toBeUndefined();
  expect(result.current.available).toBe(3);
});

it("使い切った後に枠が戻っていれば、同じ入口からそのまま始まる", async () => {
  const { source, result } = setup(0);
  await waitFor(() => expect(result.current.available).toBe(3));
  source.ask.mockResolvedValueOnce({
    kind: "answer",
    answer: {
      allowed: true,
      remaining: 4,
      limit: 5,
      signedIn: true,
      benefits: [],
    },
  });
  const start = started(await act(async () => result.current.launch()));
  expect(start.size).toBe(3);
  expect(start.useBoard.getState().currentQuestion).toBeDefined();
});

it("3問を順に開示し、完了後の候補照会では消費も再出題もしない", async () => {
  const { result, source } = setup(5);
  await waitFor(() => expect(result.current.count).toBe(3));
  for (let i = 1; i <= 3; i++) {
    await act(async () => {
      await result.current.next();
    });
    expect(result.current.index).toBe(i);
    expect(result.current.board.isAnswered).toBe(false);
    expect(source.ask).toHaveBeenCalledTimes(i);
    act(() => result.current.board.revealAnswer());
  }
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
  expect(result.current.complete).toBe(true);
  expect(result.current.count).toBe(0);
  expect(source.ask).toHaveBeenCalledTimes(3);
});
it("別端末で最後の枠を消費した場合は前の解答を維持する", async () => {
  const { result, source } = setup(2);
  await waitFor(() => expect(result.current.count).toBe(2));
  await act(async () => {
    await result.current.next();
  });
  act(() => result.current.board.revealAnswer());
  const previous = result.current.board.currentQuestion;
  await source.ask();
  await act(async () => {
    await result.current.next();
  });
  expect(result.current.board.currentQuestion).toBe(previous);
  expect(result.current.board.isAnswered).toBe(true);
  expect(result.current.count).toBe(0);
});

it("開始の応答だけが失われても同じ問題で再消費せず、次のセットで再照会する", async () => {
  const { source, result } = setup(3);
  await waitFor(() => expect(result.current.count).toBe(3));
  source.ask.mockRejectedValueOnce(new Error("offline"));
  await act(async () => {
    await result.current.next();
  });
  expect(result.current.board.currentQuestion).toBeDefined();
  expect(result.current.size).toBe(1);
  act(() => result.current.board.revealAnswer());
  await waitFor(() => expect(result.current.count).toBe(2));
  expect(source.ask).toHaveBeenCalledTimes(1);
  expect(source.peek).toHaveBeenCalledTimes(2);
});

it("開始済みの1問目と答え方を引き継ぎ、画面遷移で消費し直さない", async () => {
  const { source, result } = setup(3);
  await waitFor(() => expect(result.current.count).toBe(3));
  const start = started(await act(async () => result.current.launch()));
  const { result: play } = renderHook(() =>
    useYakuPractice(
      start.topic,
      undefined,
      "",
      () => DEFAULT_RULE_SETTINGS,
      source,
      async () => {},
      start.mode,
      start,
    ),
  );
  expect(play.current.board.currentQuestion).toBe(
    start.useBoard.getState().currentQuestion,
  );
  expect(play.current.mode).toEqual(mode);
  expect(source.ask).toHaveBeenCalledTimes(1);
  act(() => play.current.board.revealAnswer());
  await act(async () => {
    await play.current.next();
  });
  expect(play.current.index).toBe(2);
  expect(play.current.mode).toEqual(mode);
  expect(source.ask).toHaveBeenCalledTimes(2);
});

it("別の入口で使った分が、出している入口の問題数にも反映される", async () => {
  const { source, result } = setup(3);
  const { result: other } = renderHook(() =>
    useYakuPractice(
      { kind: "fu", fu: 30 },
      undefined,
      "",
      () => DEFAULT_RULE_SETTINGS,
      source,
      async () => {},
      mode,
    ),
  );
  await waitFor(() => expect(result.current.count).toBe(3));
  await waitFor(() => expect(other.current.quota?.remaining).toBe(3));
  await act(async () => {
    source.ask.mockResolvedValueOnce({
      kind: "answer",
      answer: {
        allowed: true,
        remaining: 1,
        limit: 5,
        signedIn: true,
        benefits: [],
      },
    });
    await result.current.next();
  });
  expect(other.current.quota?.remaining).toBe(1);
});

it("盤面で使った分が、元の入口の残りにも反映される", async () => {
  const { source, result } = setup(5);
  await waitFor(() => expect(result.current.count).toBe(3));
  const start = started(await act(async () => result.current.launch()));
  await waitFor(() => expect(result.current.quota?.remaining).toBe(4));
  const { result: play } = renderHook(() =>
    useYakuPractice(
      start.topic,
      undefined,
      "",
      () => DEFAULT_RULE_SETTINGS,
      source,
      async () => {},
      start.mode,
      start,
    ),
  );
  act(() => play.current.board.revealAnswer());
  await act(async () => {
    await play.current.next();
  });
  expect(result.current.quota?.remaining).toBe(3);
});

it("回答と開示を順番に残し、追加練習では正誤と進捗をリセットする", async () => {
  const { result } = setup(6);
  await waitFor(() => expect(result.current.count).toBe(3));
  const advance = () =>
    act(async () => {
      await result.current.next();
    });
  await advance();
  act(() => result.current.submit({ han: 1, fu: 30, score: 1000, yakus: [] }));
  await advance();
  act(() => result.current.board.revealAnswer());
  await advance();
  vi.mocked(fetch).mockResolvedValueOnce(
    Response.json([
      agariInput({ ...suuankouTankiAgariPayload(), doraMarkers: [5] }),
    ]),
  );
  act(() => result.current.board.revealAnswer());
  expect(result.current.verdicts).toEqual([false, undefined, undefined]);
  await waitFor(() => expect(result.current.count).toBe(1));
  await advance();
  expect(result.current.index).toBe(1);
  expect(result.current.verdicts).toEqual([]);
  expect(result.current.board.stats.total).toBe(0);
});

it("中断・解答後も同じ入口から新しい盤面を開始できる", async () => {
  const { result, source } = setup(5);
  for (let i = 1; i <= 3; i++) {
    await waitFor(() => expect(result.current.count).toBeGreaterThan(0));
    await act(async () => {
      const start = started(await result.current.launch());
      expect(start.useBoard.getState().isAnswered).toBe(false);
      if (i === 2) start.useBoard.getState().revealAnswer();
    });
    expect(result.current.index).toBe(0);
    expect(source.ask).toHaveBeenCalledTimes(i);
  }
});

it.each(["next", "launch"] as const)(
  "%s で始めた練習は、題材の役を記録に渡さず、ほかの役の結果だけを渡す",
  async (how) => {
    const onYakuAnswered = vi.fn();
    const { result } = setup(3, onYakuAnswered);
    await waitFor(() => expect(result.current.count).toBe(3));
    const launched = await act(async () => result.current[how]());
    const board =
      how === "launch"
        ? started(launched).useBoard.getState()
        : result.current.board;
    const answer = (yakus: string[]) => ({
      han: 13,
      fu: undefined,
      score: 32000,
      yakus,
    });
    act(() => board.submitAnswer(answer(["四暗刻", "平和"]), mode));
    expect(onYakuAnswered).toHaveBeenCalledTimes(1);
    const record = onYakuAnswered.mock.calls[0]![0];
    expect(record.wrong).toEqual(["Pinfu"]);
    expect([...record.correct, ...record.missed]).not.toContain("Suuankou");
  },
);

describe("resolvePracticeEntryList", () => {
  type Entry = Parameters<typeof resolvePracticeEntryList>[0][number];
  function entry(
    fu: number,
    session: Partial<Omit<Entry["session"], "quota">> & {
      readonly remaining?: number | "unlimited";
    },
  ): Entry {
    const { remaining, ...rest } = session;
    const count = rest.count ?? 0;
    const failed = rest.failed ?? false;
    return {
      topic: { kind: "fu", fu },
      begin: vi.fn(async () => {}),
      visible: failed || remaining === 0 || count > 0,
      session: {
        ready: true,
        busy: false,
        retry: vi.fn(),
        ...rest,
        count,
        failed,
        quota:
          remaining === undefined ? undefined : { remaining, signedIn: true },
      } as Entry["session"],
    };
  }
  it("候補がそろうまでと、出せる候補が無いときは何も出さない", () => {
    expect(
      resolvePracticeEntryList([
        entry(30, { count: 3, remaining: 7 }),
        entry(40, { ready: false }),
      ]),
    ).toBeUndefined();
    expect(
      resolvePracticeEntryList([entry(30, { remaining: 7 })]),
    ).toBeUndefined();
  });
  it("使い切っても行を残し、候補の無い題材の行は出さない", () => {
    const list = resolvePracticeEntryList([
      entry(30, { remaining: 0, available: 2 }),
      entry(40, { remaining: 0, available: 0 }),
    ]);
    expect(list?.rows.map(({ topic, count }) => [topic, count])).toEqual([
      [{ kind: "fu", fu: 30 }, 2],
    ]);
    expect(
      resolvePracticeEntryList([entry(30, { remaining: 0, available: 0 })]),
    ).toBeUndefined();
  });
  it("片方だけ取得に失敗したら、取れた行を残し、失敗した題材だけを取り直す", () => {
    const ok = entry(30, { count: 3, remaining: 7 });
    const failed = entry(40, { failed: true });
    const list = resolvePracticeEntryList([ok, failed]);
    expect(list?.rows.map(({ topic }) => topic)).toEqual([ok.topic]);
    list?.retry?.();
    expect(failed.session.retry).toHaveBeenCalledTimes(1);
    expect(ok.session.retry).not.toHaveBeenCalled();
  });
  it("どれかの行が許可を待つ間は全体を待ちにする", () => {
    expect(
      resolvePracticeEntryList([
        entry(30, { count: 3, remaining: 7, busy: true }),
        entry(40, { count: 3, remaining: 7 }),
      ])?.busy,
    ).toBe(true);
  });
});
