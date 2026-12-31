import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ARCHIVE_SCHEMA_VERSION,
  HaiKind,
  parseHais,
  parseTehai,
  type PracticeProblemArchiveRequest,
} from "@mahjong-scoring/core";

import { readRelatedProblem, relatedPracticeHref } from "../related-practice";

import { parseProblemPermalinkResponse } from "./mobile-api";
import {
  PROBLEM_PERMALINK_TIMEOUT_MS,
  resolveProblemSharePath,
  shareServiceUrl,
} from "./share";

const PUBLIC_ID = "0123456789abcdef";

function problem(): PracticeProblemArchiveRequest {
  const hand = parseTehai("23444m567p678s234s")!;
  return {
    kind: "agari-score",
    schemaVersion: ARCHIVE_SCHEMA_VERSION,
    payload: {
      hand: { closed: [...hand.closed], exposed: [] },
      agariHai: parseHais("4m")[0],
      isTsumo: false,
      jikaze: HaiKind.Nan,
      bakaze: HaiKind.Ton,
      doraMarkers: [HaiKind.PinZu9],
      riichi: null,
    },
  };
}

describe("parseProblemPermalinkResponse", () => {
  it("公開 ID の形の id を受け付ける（知らない項目は無視する）", () => {
    expect(
      parseProblemPermalinkResponse({ id: PUBLIC_ID, added: true }),
    ).toEqual({ id: PUBLIC_ID });
  });

  it.each([
    ["id が無い", {}],
    ["id の形が違う", { id: "../sign-in" }],
    ["オブジェクトでない", PUBLIC_ID],
  ])("%s応答は undefined", (_name, body) => {
    expect(parseProblemPermalinkResponse(body)).toBeUndefined();
  });
});

describe("resolveProblemSharePath", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("発行できたら短い URL のパスを返す", async () => {
    await expect(
      resolveProblemSharePath(problem(), async () =>
        Response.json({ id: PUBLIC_ID }),
      ),
    ).resolves.toBe(`/problems/${PUBLIC_ID}`);
  });

  it.each<[string, () => Promise<Response | undefined>]>([
    ["未ログイン等で応答が無い", async () => undefined],
    ["失敗の応答", async () => Response.json({ error: "x" }, { status: 429 })],
    ["形の違う応答", async () => Response.json({ id: "x" })],
    ["JSON でない応答", async () => new Response("<html>")],
    [
      "通信の失敗",
      async () => {
        throw new TypeError("offline");
      },
    ],
  ])("%sなら同じ盤面を開ける長い URL を返す", async (_name, issue) => {
    const shared = problem();

    const path = await resolveProblemSharePath(shared, issue);

    expect(path).toBe(relatedPracticeHref(shared));
    const url = new URL(path, "https://example.test");
    expect(url.pathname).toBe("/practice/agari-score/play");
    expect(
      readRelatedProblem(url.searchParams.get("problem") ?? "", "agari-score"),
    ).toEqual(shared);
  });

  it("応答が来なければ上限で打ち切り、要求を中断して長い URL を返す", async () => {
    const shared = problem();
    let received: AbortSignal | undefined;
    const path = resolveProblemSharePath(shared, (signal) => {
      received = signal;
      return new Promise(() => {});
    });

    await vi.advanceTimersByTimeAsync(PROBLEM_PERMALINK_TIMEOUT_MS);

    await expect(path).resolves.toBe(relatedPracticeHref(shared));
    expect(received?.aborted).toBe(true);
  });
});

describe("shareServiceUrl", () => {
  const content = {
    url: 'https://example.test/play?problem={"a":1}&b=2',
    text: "この手、何点？ #麻雀 & more",
  };

  it("X には文面と URL を渡す", () => {
    const url = new URL(shareServiceUrl("x", content));
    expect(url.origin + url.pathname).toBe("https://x.com/intent/post");
    expect(Object.fromEntries(url.searchParams)).toEqual(content);
  });

  it.each([
    ["line", "https://social-plugins.line.me/lineit/share", "url"],
    ["facebook", "https://www.facebook.com/sharer/sharer.php", "u"],
  ] as const)("%s には URL だけを渡す", (service, endpoint, param) => {
    const url = new URL(shareServiceUrl(service, content));
    expect(url.origin + url.pathname).toBe(endpoint);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      [param]: content.url,
    });
  });
});
