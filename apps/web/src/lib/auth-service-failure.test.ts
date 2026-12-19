import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthRetryableFetchError } from "@supabase/supabase-js";

import {
  authOutageErrorOf,
  classifyAuthFailure,
  isAuthServiceFailure,
} from "./auth-service-failure";
import { logExternalError } from "./log-error";

vi.mock("./log-error", async () => await import("@/test/log-error-mock"));

beforeEach(() => {
  vi.mocked(logExternalError).mockClear();
});

describe("isAuthServiceFailure", () => {
  it.each([
    ["届かない", new AuthRetryableFetchError("fetch failed", 0)],
    ["status 0", { name: "AuthApiError", status: 0 }],
    ["回数制限", { name: "AuthApiError", status: 429 }],
    ["障害", { name: "AuthApiError", status: 502 }],
    ["status を持たない", { name: "AuthUnknownError" }],
  ])("%s は答えられなかった失敗", (_, error) => {
    expect(isAuthServiceFailure(error)).toBe(true);
  });

  it.each([
    ["不正な JWT", { name: "AuthApiError", status: 403, code: "bad_jwt" }],
    ["ログアウト済み", { name: "AuthSessionMissingError", status: 400 }],
    ["削除済み", { name: "AuthApiError", status: 401 }],
  ])("%s は無効という答え", (_, error) => {
    expect(isAuthServiceFailure(error)).toBe(false);
  });
});

describe("classifyAuthFailure", () => {
  it.each([
    ["status 429", { status: 429 }],
    [
      "送信頻度制限のコード",
      { status: 400, code: "over_email_send_rate_limit" },
    ],
  ])("%s は回数制限", (_, error) => {
    expect(classifyAuthFailure(error)).toBe("rateLimited");
  });

  it.each([
    ["届かない", new AuthRetryableFetchError("fetch failed", 0)],
    ["障害", { status: 500 }],
    ["status もコードも無い", {}],
  ])("%s は認証サーバーが答えられなかった失敗", (_, error) => {
    expect(classifyAuthFailure(error)).toBe("serviceUnavailable");
  });

  it.each([
    ["使用済みのアドレス", { status: 422, code: "email_exists" }],
    ["不正な資格情報", { status: 400, code: "invalid_credentials" }],
  ])("%s は受け付けなかった失敗", (_, error) => {
    expect(classifyAuthFailure(error)).toBe("rejected");
  });
});

describe("authOutageErrorOf", () => {
  it("回数制限は記録を残さずに rateLimited を返す", () => {
    expect(authOutageErrorOf("signIn", { status: 429 })).toBe("rateLimited");
    expect(logExternalError).not.toHaveBeenCalled();
  });

  it("認証サーバーが答えられなかった失敗は記録を残して serviceUnavailable を返す", () => {
    const error = { status: 500 };
    expect(authOutageErrorOf("signIn", error)).toBe("serviceUnavailable");
    expect(logExternalError).toHaveBeenCalledWith(
      "signIn",
      "the auth server could not answer",
      error,
    );
  });

  it("認証サーバーが受け付けなかった失敗は、呼び出し側が写すので undefined を返す", () => {
    expect(
      authOutageErrorOf("signIn", { status: 400, code: "invalid_credentials" }),
    ).toBeUndefined();
    expect(logExternalError).not.toHaveBeenCalled();
  });
});
