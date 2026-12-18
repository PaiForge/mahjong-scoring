import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import {
  ADMIN_ACTOR_ID,
  ADMIN_CLIENT_IP,
  mockRecordContentAction,
  mockTransaction,
  setupAdminActor,
  setupNotAdmin,
} from "@/test/admin-action-mocks";
import { createQueryChain, type QueryChainMock } from "@/test/drizzle-mock";

/**
 * お知らせ削除のテスト
 *
 * @description
 * 物理削除で本文は他に残らない。消した行を RETURNING で受け取り、
 * 行ごと監査ログに残すことを固定する。
 */

const { mockRevalidateAnnouncementPaths } = vi.hoisted(() => ({
  mockRevalidateAnnouncementPaths: vi.fn(),
}));

vi.mock("next/cache", async () => await import("@/test/admin-action-mocks"));
vi.mock("@/lib/db", () => import("@/test/admin-action-db-mock"));
vi.mock("drizzle-orm", async () => await import("@/test/drizzle-orm-mock"));
vi.mock(
  "@/app/admin/_lib/auth",
  async () => await import("@/test/admin-action-mocks"),
);
vi.mock("@/app/admin/_lib/content-action", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/app/admin/_lib/content-action")>()),
  recordContentAction: (await import("@/test/admin-action-mocks"))
    .mockRecordContentAction,
}));
vi.mock("../../_lib/announcement-row", () => ({
  revalidateAnnouncementPaths: mockRevalidateAnnouncementPaths,
}));

import { deleteAnnouncement } from "../delete-announcement";

const ROW = {
  id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
  slug: "hello",
  title: "題",
  content: "# 本文",
  locale: "ja",
  status: "published",
};

let deleteChain: QueryChainMock;
let tx: { delete: Mock };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  deleteChain = createQueryChain([ROW]);
  tx = { delete: vi.fn(() => deleteChain) };
  setupAdminActor(tx);
});

describe("deleteAnnouncement", () => {
  it("管理者でなければ unauthorized で DB に触らない", async () => {
    setupNotAdmin();

    expect(
      await deleteAnnouncement("dddddddd-dddd-4ddd-8ddd-dddddddddddd"),
    ).toEqual({
      error: "unauthorized",
    });
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("行が無ければ errorNotFound で記録も再検証もしない", async () => {
    deleteChain = createQueryChain([]);

    expect(
      await deleteAnnouncement("00000000-0000-4000-8000-000000000000"),
    ).toEqual({
      error: "errorNotFound",
    });
    expect(mockRecordContentAction).not.toHaveBeenCalled();
    expect(mockRevalidateAnnouncementPaths).not.toHaveBeenCalled();
  });

  it("消した行を RETURNING で受け取り、行ごと監査ログに残してから再検証する", async () => {
    expect(
      await deleteAnnouncement("dddddddd-dddd-4ddd-8ddd-dddddddddddd"),
    ).toEqual({ success: true });
    expect(deleteChain.returning).toHaveBeenCalledTimes(1);
    expect(mockRecordContentAction).toHaveBeenCalledWith(tx, {
      actorId: ADMIN_ACTOR_ID,
      action: "delete_announcement",
      target: {
        type: "announcement",
        key: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
      },
      ipAddress: ADMIN_CLIENT_IP,
      metadata: { before: ROW },
    });
    expect(mockRevalidateAnnouncementPaths).toHaveBeenCalledWith("hello");
  });

  it("トランザクションが失敗したら errorDeleteFailed でログを残し、再検証しない", async () => {
    mockTransaction.mockRejectedValue(new Error("connection lost"));

    expect(
      await deleteAnnouncement("dddddddd-dddd-4ddd-8ddd-dddddddddddd"),
    ).toEqual({
      error: "errorDeleteFailed",
    });
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("[deleteAnnouncement]"),
      "connection lost",
    );
    expect(mockRecordContentAction).not.toHaveBeenCalled();
    expect(mockRevalidateAnnouncementPaths).not.toHaveBeenCalled();
  });
});
