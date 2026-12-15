// @vitest-environment jsdom
import { renderHook, act, waitFor } from "@testing-library/react";
import { it, expect, vi, afterEach } from "vitest";
import { DEFAULT_RULE_SETTINGS } from "@mahjong-scoring/core";
import {
  agariInput,
  suuankouTankiAgariPayload,
  tripleYakumanAgariPayload,
} from "../problem-facets/test-fixtures";
import { useYakuPractice } from "./use-yaku-practice";

afterEach(() => vi.unstubAllGlobals());
function setup(left: number) {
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
        agariInput(tripleYakumanAgariPayload()),
      ]),
    ),
  );
  const { result } = renderHook(() =>
    useYakuPractice(
      "四暗刻",
      undefined,
      "",
      () => DEFAULT_RULE_SETTINGS,
      source,
      async () => {},
    ),
  );
  return { source, result };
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
it("残り0問なら候補も取得しない", async () => {
  const { source, result } = setup(0);
  await waitFor(() => expect(result.current.quota?.allowed).toBe(false));
  expect(fetch).not.toHaveBeenCalled();
  expect(source.ask).not.toHaveBeenCalled();
});
