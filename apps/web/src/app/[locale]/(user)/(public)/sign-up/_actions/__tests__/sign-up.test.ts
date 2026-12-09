import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockRegisterEmailAccount, mockCookieSet } = vi.hoisted(() => ({
  mockRegisterEmailAccount: vi.fn(),
  mockCookieSet: vi.fn(),
}));

vi.mock("@/lib/rate-limit-ip", async () => await import("@/test/auth-mocks"));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/users/email-sign-up", () => ({
  registerEmailAccount: mockRegisterEmailAccount,
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ set: mockCookieSet }),
}));

import { mockEnforceIpRateLimit } from "@/test/auth-mocks";

import { signUp } from "../sign-up";

beforeEach(() => {
  vi.clearAllMocks();
  mockEnforceIpRateLimit.mockResolvedValue(null);
  mockRegisterEmailAccount.mockResolvedValue({ ok: true, userId: "user-1" });
});

describe("signUp", () => {
  it("登録が通ったら、作ったユーザーの id を確認のルートだけに送る cookie に入れる", async () => {
    expect(await signUp("a@example.com", "password1")).toEqual({
      success: true,
    });

    expect(mockCookieSet).toHaveBeenCalledWith(
      "ms_sign_up_registration",
      "user-1",
      expect.objectContaining({ httpOnly: true, path: "/auth/callback" }),
    );
  });

  it("認証サーバーが id を返さなければ cookie を入れない", async () => {
    mockRegisterEmailAccount.mockResolvedValue({ ok: true, userId: undefined });

    await signUp("a@example.com", "password1");

    expect(mockCookieSet).not.toHaveBeenCalled();
  });

  it("登録の失敗はそのまま返し、cookie を入れない", async () => {
    mockRegisterEmailAccount.mockResolvedValue({
      ok: false,
      error: "rateLimited",
    });

    expect(await signUp("a@example.com", "password1")).toEqual({
      error: "rateLimited",
    });
    expect(mockCookieSet).not.toHaveBeenCalled();
  });

  it("パスワードの規則に合わなければ登録を呼ばない", async () => {
    expect(await signUp("a@example.com", "short")).toEqual({
      error: expect.stringMatching(/^password:/),
    });
    expect(mockRegisterEmailAccount).not.toHaveBeenCalled();
  });

  it("IP の枠を超えたら登録を呼ばない", async () => {
    mockEnforceIpRateLimit.mockResolvedValue({ error: "rateLimited" });

    expect(await signUp("a@example.com", "password1")).toEqual({
      error: "rateLimited",
    });
    expect(mockRegisterEmailAccount).not.toHaveBeenCalled();
  });
});
