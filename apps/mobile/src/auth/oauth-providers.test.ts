import { describe, expect, it } from "vitest";

import { isGoogleSignInOffered, parseOAuthRedirect } from "./oauth-providers";

describe("isGoogleSignInOffered", () => {
  it("変数に google があれば iOS と Android で出す", () => {
    expect(isGoogleSignInOffered({ setting: "google", platform: "ios" })).toBe(
      true,
    );
    expect(
      isGoogleSignInOffered({ setting: "google", platform: "android" }),
    ).toBe(true);
  });

  it("変数が無いか空なら出さない", () => {
    for (const setting of [undefined, "", " "])
      expect(isGoogleSignInOffered({ setting, platform: "ios" })).toBe(false);
  });

  it("並び・大文字小文字・前後の空白に依らない", () => {
    expect(
      isGoogleSignInOffered({ setting: "apple, Google ", platform: "ios" }),
    ).toBe(true);
  });

  it("google が無い一覧と、名前の一部が合うだけの値では出さない", () => {
    expect(isGoogleSignInOffered({ setting: "apple", platform: "ios" })).toBe(
      false,
    );
    expect(
      isGoogleSignInOffered({ setting: "googleplus", platform: "ios" }),
    ).toBe(false);
  });

  it("画面確認用の web 版では出さない", () => {
    expect(isGoogleSignInOffered({ setting: "google", platform: "web" })).toBe(
      false,
    );
  });
});

describe("parseOAuthRedirect", () => {
  it("クエリから PKCE の code を読む", () => {
    expect(
      parseOAuthRedirect("mahjong-scoring://auth-callback?code=abc-123"),
    ).toEqual({ kind: "code", code: "abc-123" });
  });

  it("末尾に空のフラグメントが付いていても code を読む", () => {
    expect(
      parseOAuthRedirect("mahjong-scoring://auth-callback?code=xyz#"),
    ).toEqual({ kind: "code", code: "xyz" });
  });

  it("断られた理由をクエリからもフラグメントからも読む", () => {
    expect(
      parseOAuthRedirect(
        "mahjong-scoring://auth-callback?error=access_denied&error_description=User%20denied",
      ),
    ).toEqual({ kind: "error", description: "User denied" });
    expect(
      parseOAuthRedirect(
        "mahjong-scoring://auth-callback#error=server_error&error_description=Provider%20disabled",
      ),
    ).toEqual({ kind: "error", description: "Provider disabled" });
  });

  it("説明が無ければ error の値を返す", () => {
    expect(
      parseOAuthRedirect("mahjong-scoring://auth-callback?error=access_denied"),
    ).toEqual({ kind: "error", description: "access_denied" });
  });

  it("code も error も無い URL は失敗として扱う", () => {
    expect(parseOAuthRedirect("mahjong-scoring://auth-callback")).toEqual({
      kind: "error",
      description: "no code in redirect",
    });
  });

  it("フラグメントの中の ? をクエリとして読まない", () => {
    expect(
      parseOAuthRedirect("mahjong-scoring://auth-callback#error=denied?code=x"),
    ).toEqual({ kind: "error", description: "denied?code=x" });
  });
});
