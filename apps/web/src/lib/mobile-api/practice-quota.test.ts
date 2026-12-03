// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authorizeAs } from "@/test/mobile-auth-mock";

import { makeGrant, makePurchase } from "../billing/purchase-rows.fixture";

const {
  mockBenefits,
  mockConsume,
  mockReadUsage,
  mockListPurchases,
  mockListGrants,
} = vi.hoisted(() => ({
  mockBenefits: vi.fn(),
  mockConsume: vi.fn(),
  mockReadUsage: vi.fn(),
  mockListPurchases: vi.fn(),
  mockListGrants: vi.fn(),
}));

vi.mock("./auth", async () => await import("@/test/mobile-auth-mock"));
vi.mock("../billing/purchases", () => ({ listPurchases: mockListPurchases }));
vi.mock("../entitlements/benefit-grants", () => ({
  listBenefitGrants: mockListGrants,
}));
vi.mock("../entitlements/has-benefit", () => ({
  getActiveBenefits: mockBenefits,
}));
vi.mock("../practice-quota/consume-user-quota", () => ({
  consumeUserQuota: mockConsume,
}));
vi.mock("../practice-quota/read-user-quota", () => ({
  readUserQuotaUsage: mockReadUsage,
}));
vi.mock("../log-error", async () => await import("@/test/log-error-mock"));

import {
  handleBeginPracticeQuota,
  handlePeekPracticeQuota,
} from "./practice-quota";
import { postJsonRequest } from "@/test/request";

function beginRequest(body: unknown = { menu: "agari-score" }) {
  return postJsonRequest(
    "https://example.test/api/mobile/v1/practice-quota/begin",
    body,
  );
}

function peekRequest(menu = "agari-score") {
  return new Request(
    `https://example.test/api/mobile/v1/practice-quota?menu=${menu}`,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("APPLE_IAP_PRODUCT_ID_PRO_PASS", "help.mahjong.score.pro.pass30");
  vi.stubEnv(
    "APPLE_IAP_PRODUCT_ID_PRO_LIFETIME",
    "help.mahjong.score.pro.lifetime",
  );
  vi.stubEnv("GOOGLE_IAP_PRODUCT_ID_PRO_PASS", "");
  vi.stubEnv("GOOGLE_IAP_PRODUCT_ID_PRO_LIFETIME", "");
  authorizeAs({ userId: "user-1", username: "bob" });
  mockBenefits.mockResolvedValue(new Set());
  mockConsume.mockResolvedValue({ allowed: true, remaining: 4 });
  mockReadUsage.mockResolvedValue(2);
  mockListPurchases.mockResolvedValue([]);
  mockListGrants.mockResolvedValue([]);
});

/** いま有効な無期限の行（買い切り・無期限の付与）。開始は過去 */
const ACTIVE_SINCE = { startsAt: new Date("2026-01-01T00:00:00Z") };

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("handleBeginPracticeQuota", () => {
  it("無料ユーザーは DB で 1 つ消費し、signedIn を含めずに答える", async () => {
    const response = await handleBeginPracticeQuota(beginRequest());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      allowed: true,
      remaining: 4,
      limit: 5,
      benefits: [],
    });
    expect(mockConsume).toHaveBeenCalledWith(
      "user-1",
      "agari-score",
      expect.any(String),
      5,
    );
  });

  it("App Store でも Google Play でも販売していなければ消費せず無制限", async () => {
    vi.stubEnv("APPLE_IAP_PRODUCT_ID_PRO_LIFETIME", "");

    const body = await (await handleBeginPracticeQuota(beginRequest())).json();

    expect(body).toEqual({
      allowed: true,
      remaining: "unlimited",
      limit: "unlimited",
      benefits: [],
    });
    expect(mockConsume).not.toHaveBeenCalled();
  });

  it("Google Play だけで販売中でも 1 つ消費する", async () => {
    vi.stubEnv("APPLE_IAP_PRODUCT_ID_PRO_LIFETIME", "");
    vi.stubEnv(
      "GOOGLE_IAP_PRODUCT_ID_PRO_LIFETIME",
      "help.mahjong.score.pro.lifetime",
    );

    const body = await (await handleBeginPracticeQuota(beginRequest())).json();

    expect(body.remaining).toBe(4);
    expect(mockConsume).toHaveBeenCalled();
  });

  it("要求の OS を読まない（android と名乗っても App Store で販売中なら消費する）", async () => {
    const request = postJsonRequest(
      "https://example.test/api/mobile/v1/practice-quota/begin",
      { menu: "agari-score" },
      { "X-App-Platform": "android" },
    );

    const body = await (await handleBeginPracticeQuota(request)).json();

    expect(body.remaining).toBe(4);
    expect(mockConsume).toHaveBeenCalled();
  });

  it("Pro は消費せず無制限で、特典を返す", async () => {
    mockBenefits.mockResolvedValue(
      new Set(["unlimited_practice", "practice_tools"]),
    );

    const body = await (await handleBeginPracticeQuota(beginRequest())).json();

    expect(body.remaining).toBe("unlimited");
    expect(body.benefits).toEqual(["unlimited_practice", "practice_tools"]);
    expect(mockConsume).not.toHaveBeenCalled();
  });

  it("購入で Pro の人には Pro、運営からの付与で Pro の人には VIP のラベルを返す", async () => {
    mockBenefits.mockResolvedValue(new Set(["unlimited_practice"]));
    mockListPurchases.mockResolvedValue([
      makePurchase({ ...ACTIVE_SINCE, kind: "lifetime", expiresAt: null }),
    ]);
    expect(
      (await (await handleBeginPracticeQuota(beginRequest())).json()).planBadge,
    ).toBe("pro");

    mockListPurchases.mockResolvedValue([]);
    mockListGrants.mockResolvedValue([
      makeGrant({ ...ACTIVE_SINCE, expiresAt: null }),
    ]);
    expect(
      (await (await handleBeginPracticeQuota(beginRequest())).json()).planBadge,
    ).toBe("vip");
  });

  it("回数を数える人にはラベルを返さず、購入と付与も読まない", async () => {
    const body = await (await handleBeginPracticeQuota(beginRequest())).json();

    expect(body).not.toHaveProperty("planBadge");
    expect(mockListPurchases).not.toHaveBeenCalled();
    expect(mockListGrants).not.toHaveBeenCalled();
  });

  it("ラベルの読み出しに失敗してもラベル無しで無制限に通す", async () => {
    mockBenefits.mockResolvedValue(new Set(["unlimited_practice"]));
    mockListGrants.mockRejectedValue(new Error("db down"));

    const response = await handleBeginPracticeQuota(beginRequest());

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.remaining).toBe("unlimited");
    expect(body).not.toHaveProperty("planBadge");
  });

  it("消費が DB の失敗で数えられなければ許可して通す（fail-open）", async () => {
    mockConsume.mockRejectedValue(new Error("db down"));

    const response = await handleBeginPracticeQuota(beginRequest());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      allowed: true,
      remaining: 5,
      limit: 5,
      benefits: [],
    });
  });

  it.each([{ menu: "jantou-fu" }, {}, { menu: 1 }])(
    "回数制限の対象でない練習名は 400 invalidRequest（%#）",
    async (body) => {
      const response = await handleBeginPracticeQuota(beginRequest(body));

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "invalidRequest" });
      expect(mockConsume).not.toHaveBeenCalled();
    },
  );

  it("ユーザー名を決める前は 409 usernameRequired", async () => {
    authorizeAs({ userId: "user-1" });

    const response = await handleBeginPracticeQuota(beginRequest());

    expect(response.status).toBe(409);
    expect(mockConsume).not.toHaveBeenCalled();
  });
});

describe("handlePeekPracticeQuota", () => {
  it("消費せずに今日の残りを読む", async () => {
    const response = await handlePeekPracticeQuota(peekRequest());

    expect(await response.json()).toEqual({
      allowed: true,
      remaining: 3,
      limit: 5,
      benefits: [],
    });
    expect(mockConsume).not.toHaveBeenCalled();
  });

  it("回数制限の対象でない練習名は 400 invalidRequest", async () => {
    const response = await handlePeekPracticeQuota(peekRequest("jantou-fu"));

    expect(response.status).toBe(400);
    expect(mockReadUsage).not.toHaveBeenCalled();
  });

  it("読み取りに失敗したら 500 serverError", async () => {
    mockReadUsage.mockRejectedValue(new Error("db down"));

    const response = await handlePeekPracticeQuota(peekRequest());

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "serverError" });
  });
});
