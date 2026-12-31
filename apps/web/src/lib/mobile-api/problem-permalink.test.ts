// @vitest-environment node
/**
 * 問題の公開 URL の発行（アプリ向け）のテスト
 *
 * 入口の順序（IP の枠 → Bearer の検証・BAN → アカウントの枠 → 本文 → 検証 →
 * 発行）を、認証サーバー・プロフィール・DB だけ差し替えて、実物の
 * `authorizeMobileRequest` と枠・検証で確かめる。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createQueryChain, type QueryChainMock } from "@/test/drizzle-mock";

const {
  mockGetUser,
  mockCreateClient,
  mockGetProfileCore,
  mockHasDeletionRequest,
  mockGetClientIp,
  mockInsert,
  mockSelect,
} = vi.hoisted(() => {
  const getUser = vi.fn();
  return {
    mockGetUser: getUser,
    mockCreateClient: vi.fn(() => ({ auth: { getUser } })),
    mockGetProfileCore: vi.fn(),
    mockHasDeletionRequest: vi.fn(),
    mockGetClientIp: vi.fn(),
    mockInsert: vi.fn(),
    mockSelect: vi.fn(),
  };
});

vi.mock("@supabase/supabase-js", () => ({
  createClient: mockCreateClient,
  isAuthRetryableFetchError: () => false,
}));
vi.mock("../supabase/env", () => ({
  getSupabasePublicEnv: () => ({
    url: "https://supabase.test",
    publishableKey: "publishable",
  }),
}));
vi.mock("../client-ip", () => ({ getClientIp: mockGetClientIp }));
vi.mock("./app-usage", () => ({ recordAppUsage: vi.fn() }));
vi.mock("../db/queries", () => ({
  getProfileCoreByUserId: mockGetProfileCore,
  hasAccountDeletionRequest: mockHasDeletionRequest,
}));
vi.mock("../db", async () => ({
  ...(await import("../db/schema")),
  db: { insert: mockInsert, select: mockSelect },
}));
vi.mock("../log-error", async () => await import("@/test/log-error-mock"));

import { _resetStore, IP_RATE_LIMITS } from "../rate-limit-ip";
import {
  meldedAgariRequest,
  riichiTenpaiRequest,
} from "../practice-problems/test-requests";

import { handleIssueProblemPermalink } from "./problem-permalink";
import { postJsonRequest } from "@/test/request";
import { parseProblemPermalinkResponse } from "@mahjong-scoring/features/practice/problem-share/mobile-api";

const ENDPOINT = "https://example.test/api/mobile/v1/problems";
const LIMIT = IP_RATE_LIMITS.issueProblemPermalink.maxRequests;

const PUBLIC_ID = "0123456789abcdef";

let insertChain: QueryChainMock;

function issueRequest(
  body: unknown = meldedAgariRequest(),
  headers: Record<string, string> = {},
): Request {
  return postJsonRequest(ENDPOINT, body, {
    authorization: "Bearer token-1",
    ...headers,
  });
}

/** トークンが有効なユーザーにする（ユーザー名の有無を選べる） */
function signedInAs(userId: string, username: string | undefined = "alice") {
  mockGetUser.mockResolvedValue({
    data: { user: { id: userId, app_metadata: {} } },
  });
  mockGetProfileCore.mockResolvedValue(
    username === undefined
      ? undefined
      : { username, bannedAt: null, deletedAt: null },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  _resetStore();
  // INSERT は既存の行に当たって何も返さず、続く読み取りがその行を返す
  insertChain = createQueryChain([]);
  mockInsert.mockReturnValue(insertChain);
  mockSelect.mockImplementation(() =>
    createQueryChain([{ id: "problem-1", publicId: PUBLIC_ID }]),
  );
  mockGetClientIp.mockResolvedValue("203.0.113.1");
  mockHasDeletionRequest.mockResolvedValue(false);
  signedInAs("user-1");
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("handleIssueProblemPermalink", () => {
  it.each([
    ["ios", meldedAgariRequest(), "agari-score"],
    ["android", riichiTenpaiRequest(), "tenpai-score"],
  ])(
    "公開 ID を 200 で返し、由来を X-App-Platform の値（%s）で保存する",
    async (platform, body, kind) => {
      const response = await handleIssueProblemPermalink(
        issueRequest(body, { "X-App-Platform": platform }),
      );

      expect(response.status).toBe(200);
      expect(parseProblemPermalinkResponse(await response.json())).toEqual({
        id: PUBLIC_ID,
      });
      expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
      expect(response.headers.get("Cache-Control")).toBe("private, no-store");
      expect(insertChain.values).toHaveBeenCalledWith(
        expect.objectContaining({ kind, source: platform }),
      );
    },
  );

  it("ユーザー名を決める前（プロフィール未作成）でも発行する", async () => {
    signedInAs("user-2", undefined);

    expect((await handleIssueProblemPermalink(issueRequest())).status).toBe(
      200,
    );
  });

  it("出題ごとの収集の停止スイッチが入っていても発行する", async () => {
    vi.stubEnv("PRACTICE_PROBLEM_ARCHIVE_DISABLED", "1");

    expect((await handleIssueProblemPermalink(issueRequest())).status).toBe(
      200,
    );
  });

  it.each([
    ["形の違う本文", { kind: "agari-score" }],
    ["JSON でない本文", "{not json"],
    [
      "上限（4096 バイト）を超える本文",
      { ...meldedAgariRequest(), padding: "x".repeat(4096) },
    ],
  ])("%s は 400 invalidRequest で、保存しない", async (_name, body) => {
    const response = await handleIssueProblemPermalink(issueRequest(body));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalidRequest" });
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("トークンが無ければ 401 で、保存しない", async () => {
    const response = await handleIssueProblemPermalink(
      postJsonRequest(ENDPOINT, meldedAgariRequest()),
    );

    expect(response.status).toBe(401);
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("同じアカウントの枠を使い切ると、回線（IP）を変えても 429", async () => {
    for (let index = 0; index < LIMIT; index++) {
      mockGetClientIp.mockResolvedValue(`198.51.100.${index}`);
      expect((await handleIssueProblemPermalink(issueRequest())).status).toBe(
        200,
      );
    }
    mockGetClientIp.mockResolvedValue("192.0.2.1");

    const response = await handleIssueProblemPermalink(issueRequest());

    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: "rateLimited" });
  });

  it("DB の失敗は 500 serverError", async () => {
    insertChain.onConflictDoNothing.mockRejectedValue(new Error("down"));

    const response = await handleIssueProblemPermalink(issueRequest());

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "serverError" });
  });
});
