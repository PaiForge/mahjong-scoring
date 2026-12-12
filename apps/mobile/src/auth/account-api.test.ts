import { beforeEach, describe, expect, it, vi } from "vitest";
import { MOBILE_USERNAME_API_PATH } from "@mahjong-scoring/features/account/mobile-api";

import { jsonResponse } from "../test/api-client-mock";

const mocks = vi.hoisted(() => ({ callMobileApi: vi.fn() }));

vi.mock("./supabase-client", () => ({ supabase: undefined }));
// api-client は React Native を読むので、使う関数だけを置き換える
vi.mock("./api-client", async () => ({
  ...(await import("../test/api-client-mock")).apiClientMock,
  callMobileApi: mocks.callMobileApi,
  notifyAccountDeleted: vi.fn(),
}));
vi.mock("./use-deletion-notice", () => ({ showDeletionNotice: vi.fn() }));
vi.mock("./apple-sign-in", () => ({
  requestAppleAuthorizationCode: vi.fn(),
}));

import { fetchAccount, fetchBanNotice, registerUsername } from "./account-api";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("アカウントの API の失敗", () => {
  it.each([
    ["fetchAccount", () => fetchAccount()],
    ["fetchBanNotice", () => fetchBanNotice()],
    ["registerUsername", () => registerUsername({ username: "alice" })],
  ])("%s: 500 は serverError、それ以外は従来どおり", async (_name, call) => {
    mocks.callMobileApi.mockResolvedValue(new Response("", { status: 500 }));
    expect(await call()).toEqual({ error: "serverError" });
    mocks.callMobileApi.mockResolvedValue(
      jsonResponse(403, { error: "banned" }),
    );
    expect(await call()).toEqual({ error: "banned" });
    mocks.callMobileApi.mockResolvedValue(new Response("", { status: 404 }));
    expect(await call()).toEqual({ error: "unknown" });
  });

  it("registerUsername: 422 はユーザー名の理由を読む", async () => {
    mocks.callMobileApi.mockResolvedValue(
      jsonResponse(422, { error: "username_taken" }),
    );
    expect(await registerUsername({ username: "alice" })).toEqual({
      error: "username_taken",
    });
  });
});

describe("registerUsername の本文", () => {
  it("画面に出した利用規約の版を termsVersion として本文に載せて送る", async () => {
    mocks.callMobileApi.mockResolvedValue(jsonResponse(200, {}));
    expect(
      await registerUsername({ username: "alice", termsVersion: "2026-12-12" }),
    ).toEqual({ success: true });
    expect(mocks.callMobileApi).toHaveBeenCalledWith(MOBILE_USERNAME_API_PATH, {
      method: "POST",
      body: { username: "alice", termsVersion: "2026-12-12" },
    });
  });

  it("版を読めていないときは termsVersion を本文に載せない（サーバーが deemed として記録する）", async () => {
    mocks.callMobileApi.mockResolvedValue(jsonResponse(200, {}));
    await registerUsername({ username: "alice" });
    expect(mocks.callMobileApi).toHaveBeenCalledWith(MOBILE_USERNAME_API_PATH, {
      method: "POST",
      body: { username: "alice" },
    });
  });
});
