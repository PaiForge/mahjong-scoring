import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  mockRecordModerationAction,
  mockRevalidatePath,
  mockRevalidateTag,
  mockTransaction,
  mockUpdateUserById,
  createUpdateTxMock,
  setupAdminActor,
  setupNotAdmin,
  type UpdateTxMock,
} from "@/test/admin-action-mocks";

vi.mock("next/cache", async () => await import("@/test/admin-action-mocks"));
vi.mock("@/lib/db", () => import("@/test/admin-action-db-mock"));
vi.mock(
  "@/lib/supabase/admin",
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

import { banUser } from "../ban-user";

/** トランザクション内の `tx.update(profiles).set(...).where(...)` を受ける偽の tx */
let updateTx: UpdateTxMock;

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  updateTx = createUpdateTxMock();
  setupAdminActor(updateTx.tx);
  mockUpdateUserById.mockResolvedValue({ error: null });
});

describe("banUser", () => {
  it("管理者でなければ unauthorized で Auth にも DB にも触らない", async () => {
    setupNotAdmin();

    expect(
      await banUser("ffffffff-ffff-4fff-8fff-ffffffffffff", "理由"),
    ).toEqual({ error: "unauthorized" });
    expect(mockUpdateUserById).not.toHaveBeenCalled();
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("自分自身は BAN できない", async () => {
    expect(await banUser("admin-1", "理由")).toEqual({
      error: "cannotBanSelf",
    });
    expect(mockUpdateUserById).not.toHaveBeenCalled();
  });

  it("理由が空白だけなら invalidReason", async () => {
    expect(
      await banUser("ffffffff-ffff-4fff-8fff-ffffffffffff", "   "),
    ).toEqual({ error: "invalidReason" });
    expect(mockUpdateUserById).not.toHaveBeenCalled();
  });

  it("Auth の BAN が失敗したら banFailed で DB に触らない", async () => {
    mockUpdateUserById.mockResolvedValue({ error: { message: "boom" } });

    expect(
      await banUser("ffffffff-ffff-4fff-8fff-ffffffffffff", "理由"),
    ).toEqual({ error: "banFailed" });
    expect(mockTransaction).not.toHaveBeenCalled();
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });

  it("Auth を永久 BAN してから、bannedAt と監査ログを同じトランザクションで書く", async () => {
    const result = await banUser(
      "ffffffff-ffff-4fff-8fff-ffffffffffff",
      "  スパム ",
    );

    expect(result).toEqual({ success: true });
    expect(mockUpdateUserById).toHaveBeenCalledTimes(1);
    expect(mockUpdateUserById).toHaveBeenCalledWith(
      "ffffffff-ffff-4fff-8fff-ffffffffffff",
      {
        ban_duration: "876000h",
      },
    );
    // Auth → DB の順（Auth が失敗したら DB を汚さないため）
    expect(mockUpdateUserById.mock.invocationCallOrder[0]).toBeLessThan(
      mockTransaction.mock.invocationCallOrder[0] ?? 0,
    );
    expect(updateTx.set).toHaveBeenCalledWith({ bannedAt: expect.any(Date) });
    expect(mockRecordModerationAction).toHaveBeenCalledWith(updateTx.tx, {
      actorId: "admin-1",
      action: "ban",
      targetId: "ffffffff-ffff-4fff-8fff-ffffffffffff",
      reason: "スパム",
      ipAddress: "203.0.113.1",
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/admin/users", "layout");
    // ランキングに載るかどうかが変わるので、ランキングのキャッシュも捨てる
    expect(mockRevalidateTag).toHaveBeenCalledWith("leaderboard", "max");
  });

  it("仮登録（プロフィール無し）でも成功する — profiles の更新は 0 行で BAN は Auth にだけ残る", async () => {
    // 0 行更新は drizzle ではエラーにならない。既存の行が無くても同じ経路を通る
    updateTx.where.mockResolvedValue(undefined);

    expect(
      await banUser("44444444-4444-4444-8444-444444444444", "理由"),
    ).toEqual({ success: true });
    expect(mockUpdateUserById).toHaveBeenCalledWith(
      "44444444-4444-4444-8444-444444444444",
      {
        ban_duration: "876000h",
      },
    );
    expect(mockRecordModerationAction).toHaveBeenCalledWith(
      updateTx.tx,
      expect.objectContaining({
        action: "ban",
        targetId: "44444444-4444-4444-8444-444444444444",
      }),
    );
  });

  it("DB が失敗したら Auth の BAN を解いて banFailed", async () => {
    mockTransaction.mockRejectedValue(new Error("db down"));

    expect(
      await banUser("ffffffff-ffff-4fff-8fff-ffffffffffff", "理由"),
    ).toEqual({ error: "banFailed" });
    expect(mockUpdateUserById).toHaveBeenNthCalledWith(
      1,
      "ffffffff-ffff-4fff-8fff-ffffffffffff",
      {
        ban_duration: "876000h",
      },
    );
    expect(mockUpdateUserById).toHaveBeenNthCalledWith(
      2,
      "ffffffff-ffff-4fff-8fff-ffffffffffff",
      {
        ban_duration: "none",
      },
    );
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });

  it("Auth のロールバックも失敗したら、食い違いを対象ユーザー付きでログに残す", async () => {
    mockTransaction.mockRejectedValue(new Error("db down"));
    mockUpdateUserById
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: { message: "auth down" } });

    expect(
      await banUser("ffffffff-ffff-4fff-8fff-ffffffffffff", "理由"),
    ).toEqual({ error: "banFailed" });
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining(
        "Auth and DB disagree for ffffffff-ffff-4fff-8fff-ffffffffffff",
      ),
      expect.anything(),
    );
  });
});
