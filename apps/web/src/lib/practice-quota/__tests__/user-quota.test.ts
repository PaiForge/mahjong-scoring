import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockBenefits, mockConsume, mockRecordActivityDay } = vi.hoisted(() => ({
  mockBenefits: vi.fn(),
  mockConsume: vi.fn(),
  mockRecordActivityDay: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/entitlements/has-benefit", () => ({
  getActiveBenefits: mockBenefits,
}));
vi.mock("@/lib/billing/purchases", () => ({ listPurchases: async () => [] }));
vi.mock("@/lib/entitlements/benefit-grants", () => ({
  listBenefitGrants: async () => [],
}));
vi.mock("@/lib/log-error", async () => await import("@/test/log-error-mock"));
vi.mock("../consume-user-quota", () => ({ consumeUserQuota: mockConsume }));
vi.mock("../read-user-quota", () => ({ readUserQuotaUsage: vi.fn() }));
vi.mock("../../activity-days/record", () => ({
  recordActivityDay: mockRecordActivityDay,
}));

import { beginUserQuota, peekUserQuota } from "../user-quota";

const USER = "11111111-1111-4111-8111-111111111111";
const NOW = new Date("2026-11-20T03:00:00Z");

beforeEach(() => {
  vi.clearAllMocks();
  mockBenefits.mockResolvedValue(new Set());
});

describe("beginUserQuota の利用日の記録", () => {
  it("無料の人が 1 問始めたら、その日の利用として記録する", async () => {
    mockConsume.mockResolvedValue({ allowed: true, remaining: 4 });

    const answer = await beginUserQuota(USER, "agari-score", NOW, true);

    expect(answer.allowed).toBe(true);
    expect(mockRecordActivityDay).toHaveBeenCalledWith(USER, NOW);
  });

  it("回数を消費しない人（回数無制限）が始めたときも記録する", async () => {
    mockBenefits.mockResolvedValue(new Set(["unlimited_practice"]));

    const answer = await beginUserQuota(USER, "agari-score", NOW, true);

    expect(answer.allowed).toBe(true);
    expect(mockConsume).not.toHaveBeenCalled();
    expect(mockRecordActivityDay).toHaveBeenCalledWith(USER, NOW);
  });

  it("上限で始められなかったら記録しない", async () => {
    mockConsume.mockResolvedValue({ allowed: false, remaining: 0 });

    const answer = await beginUserQuota(USER, "agari-score", NOW, true);

    expect(answer.allowed).toBe(false);
    expect(mockRecordActivityDay).not.toHaveBeenCalled();
  });

  it("残りを読むだけ（peek）では記録しない", async () => {
    mockBenefits.mockResolvedValue(new Set(["unlimited_practice"]));

    await peekUserQuota(USER, "agari-score", NOW, true);

    expect(mockRecordActivityDay).not.toHaveBeenCalled();
  });
});
