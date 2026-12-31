import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_RULE_SETTINGS,
  type PracticeProblemArchiveRequest,
} from "@mahjong-scoring/core";
import { MOBILE_PROBLEM_PERMALINK_API_PATH } from "@mahjong-scoring/features/practice/problem-share/mobile-api";
import { relatedPracticeHref } from "@mahjong-scoring/features/practice/related-practice";
import { agariArchiveRequestOf } from "@mahjong-scoring/features/practice/archive/archive-request";
import { createAgariScoreStore } from "@mahjong-scoring/features/practice/score/use-agari-score-store";

const SITE = "https://example.test";
const PUBLIC_ID = "0123456789abcdef";
const mocks = vi.hoisted(() => ({ callMobileApi: vi.fn() }));

// api-client と app-site-url は React Native / Expo を読むので置き換える
vi.mock("../../auth/api-client", async () => ({
  ...(await import("../../test/api-client-mock")).apiClientMock,
  callMobileApi: mocks.callMobileApi,
}));
vi.mock("../../lib/app-site-url", () => ({ SITE_URL: "https://example.test" }));

const { resolveProblemShareUrl } = await import("./problem-share");

function agariProblem(): PracticeProblemArchiveRequest {
  const store = createAgariScoreStore(
    () => DEFAULT_RULE_SETTINGS,
    () => {},
  );
  store.getState().generateNewQuestion();
  const question = store.getState().currentQuestion;
  if (question === undefined) throw new Error("問題を生成できなかった");
  return agariArchiveRequestOf(question);
}

beforeEach(() => {
  mocks.callMobileApi.mockReset();
});

describe("resolveProblemShareUrl", () => {
  it("アプリ向けの発行 API へ盤面を送り、問題ページの URL を返す", async () => {
    mocks.callMobileApi.mockResolvedValue(Response.json({ id: PUBLIC_ID }));
    const problem = agariProblem();

    expect(await resolveProblemShareUrl(problem, "ja")).toBe(
      `${SITE}/problems/${PUBLIC_ID}`,
    );
    expect(mocks.callMobileApi).toHaveBeenCalledExactlyOnceWith(
      MOBILE_PROBLEM_PERMALINK_API_PATH,
      { method: "POST", body: problem, signal: expect.any(AbortSignal) },
    );
  });

  // 端末の fetch（expo/fetch）の応答は global の Response のインスタンスではない
  it("Response のインスタンスでない応答でも、発行できた短い URL を返す", async () => {
    mocks.callMobileApi.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: PUBLIC_ID }),
    });
    expect(await resolveProblemShareUrl(agariProblem(), "ja")).toBe(
      `${SITE}/problems/${PUBLIC_ID}`,
    );
  });

  it("英語のアプリからは英語のページの URL を返す", async () => {
    mocks.callMobileApi.mockResolvedValue(Response.json({ id: PUBLIC_ID }));
    expect(await resolveProblemShareUrl(agariProblem(), "en")).toBe(
      `${SITE}/en/problems/${PUBLIC_ID}`,
    );
  });

  it.each([
    ["未ログイン", () => "unauthorized"],
    ["圏外", () => "network"],
    ["上限（429）", () => new Response(null, { status: 429 })],
  ])("%s では盤面を載せた URL を返す", async (_, result) => {
    mocks.callMobileApi.mockImplementation(async () => result());
    const problem = agariProblem();
    expect(await resolveProblemShareUrl(problem, "ja")).toBe(
      `${SITE}${relatedPracticeHref(problem)}`,
    );
  });
});
