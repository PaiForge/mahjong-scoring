/**
 * @vitest-environment node
 */
/**
 * 役の解答の記録（web 向け）のルートハンドラのテスト
 *
 * 入口の順序（Origin → IP の枠 → 認証・BAN → アカウントの枠 → 本文 → 検証 → 記録）を、
 * 認証と記録の本体だけ差し替えて実物の枠で確かめる。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mockAuthenticateAndCheckBan } from "@/test/auth-mocks";

const { mockGetClientIp, mockRecord } = vi.hoisted(() => ({
  mockGetClientIp: vi.fn(),
  mockRecord: vi.fn(),
}));

vi.mock("@/lib/auth", async () => await import("@/test/auth-mocks"));
vi.mock("@/lib/client-ip", () => ({ getClientIp: mockGetClientIp }));
vi.mock("@/lib/yaku-answers/store", () => ({
  recordYakuAnswer: mockRecord,
  YAKU_ANSWER_BODY_MAX_BYTES: 2048,
}));

import { _resetStore, IP_RATE_LIMITS } from "@/lib/rate-limit-ip";

import { POST } from "./route";

const record = { correct: ["Tanyao"], missed: [], wrong: [] };

function request(body: unknown = record, origin = "https://example.test") {
  return new Request("https://example.test/api/yaku-answers", {
    method: "POST",
    headers: { origin, host: "example.test" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  _resetStore();
  mockGetClientIp.mockResolvedValue("203.0.113.1");
  mockAuthenticateAndCheckBan.mockResolvedValue({ user: { id: "user-1" } });
  mockRecord.mockResolvedValue({ ok: true });
});
afterEach(() => vi.restoreAllMocks());

describe("POST /api/yaku-answers", () => {
  it("記録できたら本文なしの 204 を返し、本人の ID と由来 web で記録する", async () => {
    const response = await POST(request());
    expect(response.status).toBe(204);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(mockRecord).toHaveBeenCalledWith("user-1", record, "web");
  });

  it("未ログインは何も記録せず 204（401 にしない）", async () => {
    mockAuthenticateAndCheckBan.mockResolvedValue({ error: "unauthorized" });
    const response = await POST(request());
    expect(response.status).toBe(204);
    expect(mockRecord).not.toHaveBeenCalled();
  });

  it("別オリジンからの要求は 403 で、記録しない", async () => {
    const response = await POST(request(record, "https://evil.test"));
    expect(response.status).toBe(403);
    expect(mockRecord).not.toHaveBeenCalled();
  });

  it("検証を通らない本文は 400、DB の失敗は 500", async () => {
    mockRecord.mockResolvedValueOnce({ ok: false, error: "invalid" });
    expect((await POST(request({}))).status).toBe(400);
    mockRecord.mockResolvedValueOnce({ ok: false, error: "saveFailed" });
    expect((await POST(request())).status).toBe(500);
  });

  it("アカウントの枠を超えたら 429 で、記録しない", async () => {
    const limit = IP_RATE_LIMITS.recordYakuAnswer.maxRequests;
    for (let i = 0; i < limit; i++) {
      // IP の枠に先に当たらないよう、回線を変えながら同じアカウントで送る
      mockGetClientIp.mockResolvedValue(
        `203.0.${Math.floor(i / 200)}.${i % 200}`,
      );
      expect((await POST(request())).status).toBe(204);
    }
    mockGetClientIp.mockResolvedValue("198.51.100.1");
    expect((await POST(request())).status).toBe(429);
    expect(mockRecord).toHaveBeenCalledTimes(limit);
  });
});
