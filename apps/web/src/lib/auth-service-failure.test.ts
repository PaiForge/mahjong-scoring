import { describe, expect, it } from "vitest";
import { AuthRetryableFetchError } from "@supabase/supabase-js";

import {
  classifyAuthFailure,
  isAuthServiceFailure,
} from "./auth-service-failure";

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
