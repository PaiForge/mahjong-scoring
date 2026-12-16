import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockResend, mockRegisterEmailAccount } = vi.hoisted(() => ({
  mockResend: vi.fn(),
  mockRegisterEmailAccount: vi.fn(),
}));

vi.mock("@/lib/rate-limit-ip", async () => await import("@/test/auth-mocks"));
vi.mock("@/lib/log-error", async () => await import("@/test/log-error-mock"));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { resend: mockResend },
  }),
}));
// 登録の本体（DB を読む）は、渡されたリダイレクト先だけを見る
vi.mock("@/lib/users/email-sign-up", () => ({
  registerEmailAccount: mockRegisterEmailAccount,
}));

import { logExternalError } from "@/lib/log-error";
import { mockEnforceIpRateLimit } from "@/test/auth-mocks";

import { signUp } from "../../../_actions/sign-up";
import { resendEmail } from "../resend-email";

beforeEach(() => {
  vi.clearAllMocks();
  mockEnforceIpRateLimit.mockResolvedValue(null);
  mockResend.mockResolvedValue({ error: null });
  mockRegisterEmailAccount.mockResolvedValue({ ok: true, userId: undefined });
});

describe("resendEmail", () => {
  it("再送メールのリンクも登録時と同じ /auth/callback に着地させる", async () => {
    // 渡し忘れると GoTrue は site_url（LP）へ着地させ、ログインしないまま終わる
    await signUp("a@example.com", "password1");
    await resendEmail("a@example.com");

    const signUpRedirect =
      mockRegisterEmailAccount.mock.calls[0]?.[1]?.emailRedirectTo;
    const resendRedirect =
      mockResend.mock.calls[0]?.[0]?.options?.emailRedirectTo;
    expect(signUpRedirect).toMatch(/\/auth\/callback$/);
    expect(resendRedirect).toBe(signUpRedirect);
  });

  it("GoTrue の送信頻度制限は rateLimited を返す", async () => {
    mockResend.mockResolvedValue({ error: { status: 429 } });
    expect(await resendEmail("a@example.com")).toEqual({
      error: "rateLimited",
    });
  });

  it("認証サーバーが答えられなかったら serviceUnavailable を返し記録する", async () => {
    mockResend.mockResolvedValue({ error: { status: 500 } });
    expect(await resendEmail("a@example.com")).toEqual({
      error: "serviceUnavailable",
    });
    expect(logExternalError).toHaveBeenCalledOnce();
  });

  it("それ以外の失敗は resendFailed を返す", async () => {
    mockResend.mockResolvedValue({ error: { status: 422 } });
    expect(await resendEmail("a@example.com")).toEqual({
      error: "resendFailed",
    });
  });
});
