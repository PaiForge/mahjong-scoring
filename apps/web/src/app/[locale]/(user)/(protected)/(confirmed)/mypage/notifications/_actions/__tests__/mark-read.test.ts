import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockGuard, mockMarkOne, mockMarkAll, mockMarkAllAnnouncements } =
  vi.hoisted(() => ({
    mockGuard: vi.fn(),
    mockMarkOne: vi.fn(),
    mockMarkAll: vi.fn(),
    mockMarkAllAnnouncements: vi.fn(),
  }));

vi.mock("@/lib/action-guard", () => ({ guardUserAction: mockGuard }));
vi.mock("@/lib/notifications/queries", () => ({
  markNotificationRead: mockMarkOne,
  markAllNotificationsRead: mockMarkAll,
}));
vi.mock("@/lib/notifications/announcements", () => ({
  markAllAnnouncementsRead: mockMarkAllAnnouncements,
}));

import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "../mark-read";

const ID = "11111111-1111-4111-8111-111111111111";

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mockGuard.mockResolvedValue({ user: { id: "u1" } });
  mockMarkOne.mockResolvedValue(undefined);
  mockMarkAll.mockResolvedValue(undefined);
});

describe("markNotificationReadAction", () => {
  it("UUID でない id はガードより前に弾く", async () => {
    expect(await markNotificationReadAction("n1")).toEqual({
      error: "invalidId",
    });
    expect(mockGuard).not.toHaveBeenCalled();
  });

  it("ガードのエラー（未認証・BAN・レート制限）をそのまま返す", async () => {
    mockGuard.mockResolvedValue({ error: "unauthorized" });
    expect(await markNotificationReadAction(ID)).toEqual({
      error: "unauthorized",
    });
    expect(mockMarkOne).not.toHaveBeenCalled();
  });

  it("本人のユーザー ID で既読にする", async () => {
    expect(await markNotificationReadAction(ID)).toEqual({ success: true });
    expect(mockGuard).toHaveBeenCalledWith("markNotificationsRead");
    expect(mockMarkOne).toHaveBeenCalledWith("u1", ID);
  });

  it("DB が失敗したら markFailed でログを残す", async () => {
    mockMarkOne.mockRejectedValue(new Error("down"));
    expect(await markNotificationReadAction(ID)).toEqual({
      error: "markFailed",
    });
    expect(console.error).toHaveBeenCalled();
  });
});

describe("markAllNotificationsReadAction", () => {
  it("「あなた宛て」では、お知らせの未読に触らない", async () => {
    expect(await markAllNotificationsReadAction("personal", "ja")).toEqual({
      success: true,
    });
    expect(mockMarkAll).toHaveBeenCalledWith("u1");
    expect(mockMarkAllAnnouncements).not.toHaveBeenCalled();
  });

  it("「お知らせ」では、ページの言語のお知らせだけを既読にする", async () => {
    expect(await markAllNotificationsReadAction("announcements", "en")).toEqual(
      { success: true },
    );
    expect(mockMarkAllAnnouncements).toHaveBeenCalledWith("u1", "en");
    expect(mockMarkAll).not.toHaveBeenCalled();
  });

  it.each([
    ["all", "ja"],
    ["announcements", "fr"],
    [undefined, undefined],
  ])(
    "知らないタブ・言語（%s, %s）はガードより前に弾く",
    async (tab, locale) => {
      const action = markAllNotificationsReadAction as (
        tab: unknown,
        locale: unknown,
      ) => Promise<unknown>;
      expect(await action(tab, locale)).toEqual({ error: "invalidTab" });
      expect(mockGuard).not.toHaveBeenCalled();
    },
  );

  it("DB が失敗したら markFailed でログを残す", async () => {
    mockMarkAllAnnouncements.mockRejectedValueOnce(new Error("down"));
    expect(await markAllNotificationsReadAction("announcements", "ja")).toEqual(
      { error: "markFailed" },
    );
    expect(console.error).toHaveBeenCalled();
  });

  it("ガードのエラーをそのまま返す", async () => {
    mockGuard.mockResolvedValue({ error: "banned" });
    expect(await markAllNotificationsReadAction("personal", "ja")).toEqual({
      error: "banned",
    });
    expect(mockMarkAll).not.toHaveBeenCalled();
  });
});
