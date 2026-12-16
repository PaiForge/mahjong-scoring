import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockClientIp, mockRegisterEmailAccount } = vi.hoisted(() => ({
  mockClientIp: vi.fn(),
  mockRegisterEmailAccount: vi.fn(),
}));

vi.mock("../client-ip", () => ({ getClientIp: mockClientIp }));
vi.mock("../users/email-sign-up", () => ({
  registerEmailAccount: mockRegisterEmailAccount,
}));
vi.mock("../supabase/env", () => ({
  getSupabasePublicEnv: () => ({
    url: "http://127.0.0.1:56321",
    publishableKey: "anon",
  }),
}));

import { _resetStore } from "../rate-limit-ip";
import { handleMobileSignUp } from "./sign-up";

function request(body: unknown): Request {
  return new Request("http://localhost/api/mobile/v1/sign-up", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const VALID = { email: " someone@example.com ", password: "pass1234" };

beforeEach(() => {
  _resetStore();
  vi.clearAllMocks();
  mockClientIp.mockResolvedValue("203.0.113.1");
  mockRegisterEmailAccount.mockResolvedValue({ ok: true, userId: "u1" });
});

describe("handleMobileSignUp", () => {
  it("登録元をアプリにして登録の本体を呼び、通れば success を返す", async () => {
    const response = await handleMobileSignUp(request(VALID));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true });
    expect(mockRegisterEmailAccount).toHaveBeenCalledWith(
      expect.objectContaining({ auth: expect.anything() }),
      expect.objectContaining({
        email: "someone@example.com",
        password: "pass1234",
        client: "mobile",
      }),
    );
  });

  it("パスワードの規則に合わなければ 422 で理由を返し、登録を呼ばない", async () => {
    const response = await handleMobileSignUp(
      request({ ...VALID, password: "abcdefgh" }),
    );

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "password:missingDigit" });
    expect(mockRegisterEmailAccount).not.toHaveBeenCalled();
  });

  it("メールアドレスが空なら 422 signUpFailed", async () => {
    const response = await handleMobileSignUp(
      request({ ...VALID, email: "  " }),
    );

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "signUpFailed" });
  });

  it("本文の形が違えば 400", async () => {
    const response = await handleMobileSignUp(request({ email: 1 }));

    expect(response.status).toBe(400);
    expect(mockRegisterEmailAccount).not.toHaveBeenCalled();
  });

  it("登録の本体の失敗は 422、回数の上限は 429", async () => {
    mockRegisterEmailAccount.mockResolvedValueOnce({
      ok: false,
      error: "signUpFailed",
    });
    const failed = await handleMobileSignUp(request(VALID));
    expect(failed.status).toBe(422);
    expect(await failed.json()).toEqual({ error: "signUpFailed" });

    mockRegisterEmailAccount.mockResolvedValueOnce({
      ok: false,
      error: "rateLimited",
    });
    const limited = await handleMobileSignUp(request(VALID));
    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({ error: "rateLimited" });
  });

  it("認証サーバーが答えられなかったら 500 serverError（送り直してよい）", async () => {
    mockRegisterEmailAccount.mockResolvedValueOnce({
      ok: false,
      error: "serviceUnavailable",
    });
    const response = await handleMobileSignUp(request(VALID));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "serverError" });
  });

  it("同じ IP から 6 回目は登録を呼ばずに 429", async () => {
    for (let i = 0; i < 5; i++) await handleMobileSignUp(request(VALID));
    mockRegisterEmailAccount.mockClear();

    const response = await handleMobileSignUp(request(VALID));

    expect(response.status).toBe(429);
    expect(mockRegisterEmailAccount).not.toHaveBeenCalled();
  });
});
