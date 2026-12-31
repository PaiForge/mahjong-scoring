/**
 * @vitest-environment node
 */
/**
 * 問題の公開 URL の発行（web 向け）のルートハンドラのテスト
 *
 * 入口の順序（Origin → IP の枠 → 認証・BAN → アカウントの枠 → 本文 → 検証 →
 * 発行）を、認証と DB だけ差し替えて実物の枠・検証で確かめる。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mockAuthenticateAndCheckBan } from "@/test/auth-mocks";
import { createQueryChain, type QueryChainMock } from "@/test/drizzle-mock";

const { mockGetClientIp, mockInsert, mockSelect } = vi.hoisted(() => ({
  mockGetClientIp: vi.fn(),
  mockInsert: vi.fn(),
  mockSelect: vi.fn(),
}));

vi.mock("@/lib/auth", async () => await import("@/test/auth-mocks"));
vi.mock("@/lib/client-ip", () => ({ getClientIp: mockGetClientIp }));
vi.mock("@/lib/db", async () => ({
  ...(await import("@/lib/db/schema")),
  db: { insert: mockInsert, select: mockSelect },
}));
vi.mock("@/lib/log-error", async () => await import("@/test/log-error-mock"));

import { _resetStore, IP_RATE_LIMITS } from "@/lib/rate-limit-ip";
import {
  meldedAgariRequest,
  riichiTenpaiRequest,
} from "@/lib/practice-problems/test-requests";

import { POST } from "./route";
import { postJsonRequest } from "@/test/request";

const ENDPOINT = "https://example.test/api/problems";
const LIMIT = IP_RATE_LIMITS.issueProblemPermalink.maxRequests;
const PUBLIC_ID = "0123456789abcdef";

let insertChain: QueryChainMock;

/** 同一オリジンからの POST */
function issueRequest(
  body: unknown = meldedAgariRequest(),
  origin = "https://example.test",
): Request {
  return postJsonRequest(ENDPOINT, body, { origin, host: "example.test" });
}

function signedInAs(userId: string) {
  mockAuthenticateAndCheckBan.mockResolvedValue({ user: { id: userId } });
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
  signedInAs("user-1");
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/problems", () => {
  it.each([
    ["和了形", meldedAgariRequest(), "agari-score"],
    ["聴牌形", riichiTenpaiRequest(), "tenpai-score"],
  ])("%sの盤面の公開 ID を 200 で返す", async (_name, body, kind) => {
    const response = await POST(issueRequest(body));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id: PUBLIC_ID });
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(insertChain.values).toHaveBeenCalledWith(
      expect.objectContaining({ kind, source: "web" }),
    );
  });

  it("出題ごとの収集の停止スイッチが入っていても発行する", async () => {
    vi.stubEnv("PRACTICE_PROBLEM_ARCHIVE_DISABLED", "1");

    expect((await POST(issueRequest())).status).toBe(200);
  });

  it.each([
    ["形の違う本文", { kind: "agari-score" }],
    ["未知の版", { ...meldedAgariRequest(), schemaVersion: 3 }],
    ["JSON でない本文", "{not json"],
    [
      "上限（4096 バイト）を超える本文",
      { ...meldedAgariRequest(), padding: "x".repeat(4096) },
    ],
  ])("%s は 400 で、保存しない", async (_name, body) => {
    const response = await POST(issueRequest(body));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalidRequest" });
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("未ログインは 401（人の操作なので、黙って捨てない）", async () => {
    mockAuthenticateAndCheckBan.mockResolvedValue({ error: "unauthorized" });

    const response = await POST(issueRequest());

    expect(response.status).toBe(401);
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("BAN 中は 403", async () => {
    mockAuthenticateAndCheckBan.mockResolvedValue({ error: "banned" });

    const response = await POST(issueRequest());

    expect(response.status).toBe(403);
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("他のサイトからの要求（Origin 不正）は認証の前に 403", async () => {
    const response = await POST(
      issueRequest(meldedAgariRequest(), "https://evil.example"),
    );

    expect(response.status).toBe(403);
    expect(mockAuthenticateAndCheckBan).not.toHaveBeenCalled();
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("同じ IP の枠を使い切ると、アカウントが違っても 429", async () => {
    for (let index = 0; index < LIMIT; index++) {
      signedInAs(`user-${index}`);
      expect((await POST(issueRequest())).status).toBe(200);
    }
    signedInAs("user-next");

    const response = await POST(issueRequest());

    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: "rateLimited" });
    expect(mockAuthenticateAndCheckBan).toHaveBeenCalledTimes(LIMIT);
  });

  it("同じアカウントの枠を使い切ると、回線（IP）を変えても 429", async () => {
    for (let index = 0; index < LIMIT; index++) {
      mockGetClientIp.mockResolvedValue(`198.51.100.${index}`);
      expect((await POST(issueRequest())).status).toBe(200);
    }
    mockGetClientIp.mockResolvedValue("192.0.2.1");

    const response = await POST(issueRequest());

    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: "rateLimited" });
    expect(mockInsert).toHaveBeenCalledTimes(LIMIT);
  });

  it("DB の失敗は 500", async () => {
    insertChain.onConflictDoNothing.mockImplementation(() => {
      throw new Error("down");
    });

    const response = await POST(issueRequest());

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "serverError" });
  });
});
