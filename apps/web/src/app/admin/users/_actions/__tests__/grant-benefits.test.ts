import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  mockNotify,
  mockRecordModerationAction,
  mockRevalidatePath,
  mockTransaction,
  setupAdminActor,
  setupNotAdmin,
} from "@/test/admin-action-mocks";

const { mockInsertBenefitGrant } = vi.hoisted(() => ({
  mockInsertBenefitGrant: vi.fn(),
}));

vi.mock("next/cache", async () => await import("@/test/admin-action-mocks"));
vi.mock("@/lib/db", () => import("@/test/admin-action-db-mock"));
vi.mock("@/lib/entitlements/benefit-grants", () => ({
  insertBenefitGrant: mockInsertBenefitGrant,
}));
vi.mock(
  "@/lib/notifications/create-notification",
  async () => await import("@/test/admin-action-mocks"),
);
vi.mock(
  "../../../_lib/auth",
  async () => await import("@/test/admin-action-mocks"),
);
vi.mock("../../_lib/moderation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../_lib/moderation")>()),
  recordModerationAction: (await import("@/test/admin-action-mocks"))
    .mockRecordModerationAction,
}));

import { grantBenefits } from "../grant-benefits";

const TX = { tag: "tx" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  setupAdminActor(TX);
  mockInsertBenefitGrant.mockResolvedValue({
    id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
    plan: "pro",
    benefits: ["unlimited_practice", "practice_tools"],
    expiresAt: new Date("2026-10-31T00:00:00Z"),
  });
});

describe("grantBenefits", () => {
  it("管理者でなければ unauthorized で何も書かない", async () => {
    setupNotAdmin();

    expect(
      await grantBenefits(
        "ffffffff-ffff-4fff-8fff-ffffffffffff",
        "days30",
        "monitor",
        "理由",
      ),
    ).toEqual({
      error: "unauthorized",
    });
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("列挙に無い期間は invalidDuration", async () => {
    expect(
      await grantBenefits(
        "ffffffff-ffff-4fff-8fff-ffffffffffff",
        "days7",
        "monitor",
        "理由",
      ),
    ).toEqual({
      error: "invalidDuration",
    });
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("列挙に無い種別は invalidCategory", async () => {
    expect(
      await grantBenefits(
        "ffffffff-ffff-4fff-8fff-ffffffffffff",
        "days30",
        "friend",
        "理由",
      ),
    ).toEqual({
      error: "invalidCategory",
    });
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("理由が上限を超えたら invalidReason で何も書かない", async () => {
    expect(
      await grantBenefits(
        "ffffffff-ffff-4fff-8fff-ffffffffffff",
        "days30",
        "monitor",
        "あ".repeat(1001),
      ),
    ).toEqual({ error: "invalidReason" });
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("理由は任意で、空白だけなら付与行にも監査ログにも理由を残さない", async () => {
    expect(
      await grantBenefits(
        "ffffffff-ffff-4fff-8fff-ffffffffffff",
        "days30",
        "earlyAdopter",
        "   ",
      ),
    ).toEqual({
      success: true,
    });

    expect(mockInsertBenefitGrant).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({ reason: undefined, category: "earlyAdopter" }),
    );
    expect(mockRecordModerationAction).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({ reason: undefined }),
    );
  });

  it("付与行と監査ログを同じトランザクションで書き、一覧を再検証する", async () => {
    const result = await grantBenefits(
      "ffffffff-ffff-4fff-8fff-ffffffffffff",
      "days30",
      "monitor",
      "  モニター ",
    );

    expect(result).toEqual({ success: true });
    expect(mockInsertBenefitGrant).toHaveBeenCalledWith(TX, {
      userId: "ffffffff-ffff-4fff-8fff-ffffffffffff",
      plan: "pro",
      reason: "モニター",
      category: "monitor",
      grantedBy: "admin-1",
      durationDays: 30,
    });
    expect(mockRecordModerationAction).toHaveBeenCalledWith(TX, {
      actorId: "admin-1",
      action: "grant_benefits",
      targetId: "ffffffff-ffff-4fff-8fff-ffffffffffff",
      reason: "モニター",
      ipAddress: "203.0.113.1",
      metadata: {
        grantId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
        plan: "pro",
        category: "monitor",
        benefits: ["unlimited_practice", "practice_tools"],
        expiresAt: "2026-10-31T00:00:00.000Z",
      },
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/admin/benefit-grants");
  });

  it("付与できたら付与先に通知する（期限は付与行と同じ）", async () => {
    await grantBenefits(
      "ffffffff-ffff-4fff-8fff-ffffffffffff",
      "days30",
      "monitor",
      "モニター",
    );

    expect(mockNotify).toHaveBeenCalledWith({
      userId: "ffffffff-ffff-4fff-8fff-ffffffffffff",
      type: "benefit_granted",
      target: {
        type: "benefit_grant",
        id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
      },
      metadata: {
        plan: "pro",
        expiresAt: "2026-10-31T00:00:00.000Z",
        title: undefined,
        body: undefined,
      },
    });
  });

  it("通知のタイトルと本文は前後の空白を除いて通知と監査ログに載せる", async () => {
    await grantBenefits(
      "ffffffff-ffff-4fff-8fff-ffffffffffff",
      "days30",
      "monitor",
      "モニター",
      {
        title: "  永久無料パスが付与されました ",
        body: " いつもありがとう\nございます ",
      },
    );

    const expected = {
      title: "永久無料パスが付与されました",
      body: "いつもありがとう\nございます",
    };
    expect(mockNotify).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: expect.objectContaining(expected),
      }),
    );
    expect(mockRecordModerationAction).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        metadata: expect.objectContaining(expected),
      }),
    );
  });

  it("タイトルか本文が上限を超えたら invalidNotice で何も書かない", async () => {
    expect(
      await grantBenefits(
        "ffffffff-ffff-4fff-8fff-ffffffffffff",
        "days30",
        "monitor",
        "モニター",
        {
          title: "あ".repeat(61),
        },
      ),
    ).toEqual({ error: "invalidNotice" });
    expect(
      await grantBenefits(
        "ffffffff-ffff-4fff-8fff-ffffffffffff",
        "days30",
        "monitor",
        "モニター",
        {
          body: "あ".repeat(1001),
        },
      ),
    ).toEqual({ error: "invalidNotice" });
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("無期限は durationDays undefined で、監査ログの expiresAt は null", async () => {
    mockInsertBenefitGrant.mockResolvedValue({
      id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
      plan: "pro",
      benefits: ["unlimited_practice"],
      expiresAt: null,
    });

    await grantBenefits(
      "ffffffff-ffff-4fff-8fff-ffffffffffff",
      "permanent",
      "monitor",
      "補償",
    );

    expect(mockInsertBenefitGrant).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({ durationDays: undefined }),
    );
    expect(mockRecordModerationAction).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        metadata: expect.objectContaining({ expiresAt: null }),
      }),
    );
  });

  it("DB が失敗したら grantFailed でログを残す", async () => {
    mockTransaction.mockRejectedValue(new Error("fk violation"));

    expect(
      await grantBenefits(
        "ffffffff-ffff-4fff-8fff-ffffffffffff",
        "days30",
        "monitor",
        "理由",
      ),
    ).toEqual({
      error: "grantFailed",
    });
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("[grantBenefits]"),
      "fk violation",
    );
    expect(mockRevalidatePath).not.toHaveBeenCalled();
    expect(mockNotify).not.toHaveBeenCalled();
  });

  // Server Action は任意の本文で呼べる。引数の型は約束でしかない
  it.each([
    ["uuid でない対象", ["u1", "days30", "monitor", "理由"], "grantFailed"],
    [
      "文字列でない理由",
      ["ffffffff-ffff-4fff-8fff-ffffffffffff", "days30", "monitor", { a: 1 }],
      "invalidReason",
    ],
    [
      "文字列でないお知らせの文",
      [
        "ffffffff-ffff-4fff-8fff-ffffffffffff",
        "days30",
        "monitor",
        "理由",
        { title: ["x"] },
      ],
      "invalidNotice",
    ],
    [
      "オブジェクトでないお知らせ",
      ["ffffffff-ffff-4fff-8fff-ffffffffffff", "days30", "monitor", "理由", 1],
      "invalidNotice",
    ],
  ])("型どおりでない引数（%s）は投げずに断る", async (_, args, error) => {
    expect(
      await grantBenefits(
        ...(args as unknown as Parameters<typeof grantBenefits>),
      ),
    ).toEqual({ error });
    expect(mockInsertBenefitGrant).not.toHaveBeenCalled();
  });
});
