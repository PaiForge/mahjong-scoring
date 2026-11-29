import { beforeEach, describe, expect, it, vi } from "vitest";

import { callMobileApi, jsonResponse } from "../test/api-client-mock";

// api-client は React Native を読むので置き換える
vi.mock(
  "../auth/api-client",
  async () => await import("../test/api-client-mock"),
);

import {
  fetchLeaderboardVisibility,
  saveLeaderboardVisibility,
} from "./leaderboard-api";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("fetchLeaderboardVisibility", () => {
  it("404 は notFound、500 は serverError", async () => {
    callMobileApi.mockResolvedValue(new Response("", { status: 404 }));
    expect(await fetchLeaderboardVisibility("user-a")).toEqual({
      error: "notFound",
    });
    callMobileApi.mockResolvedValue(new Response("", { status: 500 }));
    expect(await fetchLeaderboardVisibility("user-a")).toEqual({
      error: "serverError",
    });
  });
});

describe("saveLeaderboardVisibility", () => {
  it("本人の名義で送り、成功なら success", async () => {
    callMobileApi.mockResolvedValue(jsonResponse(200, { success: true }));

    expect(await saveLeaderboardVisibility("user-a", true)).toEqual({
      success: true,
    });
    expect(callMobileApi).toHaveBeenCalledWith(
      "/api/mobile/v1/leaderboard/visibility",
      { method: "POST", body: { hidden: true }, asUser: "user-a" },
    );
  });

  it("500 は serverError、それ以外は従来どおり", async () => {
    callMobileApi.mockResolvedValue(new Response("", { status: 500 }));
    expect(await saveLeaderboardVisibility("user-a", true)).toEqual({
      error: "serverError",
    });
    callMobileApi.mockResolvedValue(jsonResponse(403, { error: "banned" }));
    expect(await saveLeaderboardVisibility("user-a", true)).toEqual({
      error: "banned",
    });
    callMobileApi.mockResolvedValue(new Response("", { status: 404 }));
    expect(await saveLeaderboardVisibility("user-a", true)).toEqual({
      error: "unknown",
    });
  });
});
