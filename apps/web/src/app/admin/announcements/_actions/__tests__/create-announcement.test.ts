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
 * お知らせ作成のテスト
 *
 * @description
 * 作った行を監査ログに残すこと、失敗を例外にせずキーで返すこと（重複は
 * errorDuplicate、それ以外の DB の失敗は errorSaveFailed）を固定する。
 */

const { mockRevalidateAnnouncementPaths, mockNotifyMembersOnce, DUPLICATE } =
  vi.hoisted(() => ({
    mockRevalidateAnnouncementPaths: vi.fn(),
    mockNotifyMembersOnce: vi.fn(),
    DUPLICATE: new Error("duplicate"),
  }));

vi.mock("next/cache", async () => await import("@/test/admin-action-mocks"));
vi.mock("@/lib/db", () => import("@/test/admin-action-db-mock"));
vi.mock("@/lib/notifications/announcements", () => ({
  notifyMembersOnce: mockNotifyMembersOnce,
}));
vi.mock("@/lib/db/extract-pg-error-code", () => ({
  isUniqueViolation: (error: unknown) => error === DUPLICATE,
}));
vi.mock(
  "@/app/admin/_lib/auth",
  async () => await import("@/test/admin-action-mocks"),
);
vi.mock("@/app/admin/_lib/content-action", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/app/admin/_lib/content-action")>()),
  recordContentAction: (await import("@/test/admin-action-mocks"))
    .mockRecordContentAction,
}));
vi.mock("../../_lib/announcement-row", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../_lib/announcement-row")>()),
  revalidateAnnouncementPaths: mockRevalidateAnnouncementPaths,
}));

import { createAnnouncement } from "../create-announcement";

const INPUT = {
  slug: "hello",
  title: "題",
  content: "# 本文",
  locale: "ja",
  status: "draft",
  publishedAt: null,
  pinned: false,
  notifyMembers: false,
};

/** 公開状態で、会員の未読も求めた入力 */
const PUBLISH_AND_NOTIFY = {
  ...INPUT,
  status: "published",
  publishedAt: "2026-12-26T09:00",
  notifyMembers: true,
};

const ROW = { id: "ann-1", slug: "hello", title: "題", content: "# 本文" };

let insertChain: QueryChainMock;
let tx: { insert: Mock };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  insertChain = createQueryChain([ROW]);
  tx = { insert: vi.fn(() => insertChain) };
  setupAdminActor(tx);
});

describe("createAnnouncement", () => {
  it("管理者でなければ unauthorized で DB に触らない", async () => {
    setupNotAdmin();

    expect(await createAnnouncement(INPUT)).toEqual({ error: "unauthorized" });
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("作った行を監査ログに残し、お知らせの画面を再検証する", async () => {
    expect(await createAnnouncement(INPUT)).toEqual({
      success: true,
      id: "ann-1",
    });
    expect(mockRecordContentAction).toHaveBeenCalledWith(tx, {
      actorId: ADMIN_ACTOR_ID,
      action: "create_announcement",
      target: { type: "announcement", key: "ann-1" },
      ipAddress: ADMIN_CLIENT_IP,
      metadata: { after: ROW },
    });
    expect(mockRevalidateAnnouncementPaths).toHaveBeenCalledWith("hello");
  });

  it("公開して未読を求めたら、同じトランザクションで会員へ配り、人数を監査ログに残す", async () => {
    mockNotifyMembersOnce.mockResolvedValue(12);

    await createAnnouncement(PUBLISH_AND_NOTIFY);

    expect(mockNotifyMembersOnce).toHaveBeenCalledWith(tx, ROW);
    expect(mockRecordContentAction).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        metadata: { after: ROW, notifiedMembers: 12 },
      }),
    );
  });

  it.each([
    ["未読を求めていない公開", { ...PUBLISH_AND_NOTIFY, notifyMembers: false }],
    ["下書き", { ...INPUT, notifyMembers: true }],
  ])("%sでは配らない", async (_, input) => {
    await createAnnouncement(input);
    expect(mockNotifyMembersOnce).not.toHaveBeenCalled();
  });

  it("配布に失敗したら保存も失敗にする", async () => {
    mockNotifyMembersOnce.mockRejectedValue(new Error("connection lost"));

    expect(await createAnnouncement(PUBLISH_AND_NOTIFY)).toEqual({
      error: "errorSaveFailed",
    });
    expect(mockRevalidateAnnouncementPaths).not.toHaveBeenCalled();
  });

  it("slug の重複は errorDuplicate", async () => {
    mockTransaction.mockRejectedValue(DUPLICATE);

    expect(await createAnnouncement(INPUT)).toEqual({
      error: "errorDuplicate",
    });
    expect(console.error).not.toHaveBeenCalled();
    expect(mockRevalidateAnnouncementPaths).not.toHaveBeenCalled();
  });

  it("重複以外の DB の失敗は errorSaveFailed でログを残し、例外を外へ投げない", async () => {
    mockTransaction.mockRejectedValue(new Error("connection lost"));

    expect(await createAnnouncement(INPUT)).toEqual({
      error: "errorSaveFailed",
    });
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("[createAnnouncement]"),
      "connection lost",
    );
    expect(mockRevalidateAnnouncementPaths).not.toHaveBeenCalled();
  });
});
