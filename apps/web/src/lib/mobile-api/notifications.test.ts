import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  authorizeAs,
  mockAuthorizeMobileRequest,
} from "@/test/mobile-auth-mock";

const {
  mockList,
  mockCountUnread,
  mockMarkOne,
  mockMarkAll,
  mockListUnreadAnnouncements,
  mockMarkAnnouncement,
  mockMarkAllAnnouncements,
} = vi.hoisted(() => ({
  mockList: vi.fn(),
  mockCountUnread: vi.fn(),
  mockMarkOne: vi.fn(),
  mockMarkAll: vi.fn(),
  mockListUnreadAnnouncements: vi.fn(),
  mockMarkAnnouncement: vi.fn(),
  mockMarkAllAnnouncements: vi.fn(),
}));

vi.mock("./auth", async () => await import("@/test/mobile-auth-mock"));
vi.mock("../notifications/queries", () => ({
  listNotifications: mockList,
  countUnreadNotifications: mockCountUnread,
  markNotificationRead: mockMarkOne,
  markAllNotificationsRead: mockMarkAll,
}));
vi.mock("../notifications/announcements", () => ({
  listUnreadAnnouncementSlugs: mockListUnreadAnnouncements,
  markAnnouncementRead: mockMarkAnnouncement,
  markAllAnnouncementsRead: mockMarkAllAnnouncements,
}));
vi.mock("../log-error", async () => await import("@/test/log-error-mock"));

import {
  handleMarkNotificationsRead,
  handleReadNotifications,
  handleReadUnreadAnnouncements,
} from "./notifications";
import { postJsonRequest } from "@/test/request";

const URL_BASE = "https://example.test/api/mobile/v1/notifications";
const NOTIFICATION_ID = "11111111-1111-4111-8111-111111111111";

beforeEach(() => {
  vi.clearAllMocks();
  authorizeAs({ userId: "me", username: "me" });
  mockList.mockResolvedValue({ items: [], totalPages: 1, currentPage: 1 });
  mockCountUnread.mockResolvedValue(0);
  mockMarkOne.mockResolvedValue(undefined);
  mockMarkAll.mockResolvedValue(undefined);
  mockListUnreadAnnouncements.mockResolvedValue([]);
  mockMarkAnnouncement.mockResolvedValue(true);
  mockMarkAllAnnouncements.mockResolvedValue(undefined);
});

/** ユーザー名を決める前の認証の結果 */
function withoutUsername() {
  authorizeAs({ userId: "me" });
}

function postRead(body: unknown) {
  return postJsonRequest(`${URL_BASE}/read`, body, {
    "Content-Type": "application/json",
  });
}

describe("handleReadNotifications", () => {
  it("本人の通知の 1 ページを日時を ISO 8601 にして、未読数と一緒に返す", async () => {
    mockList.mockResolvedValue({
      items: [
        {
          id: NOTIFICATION_ID,
          type: "purchase_completed",
          metadata: {
            plan: "pro",
            kind: "pass",
            expiresAt: "2026-10-31T03:00:00.000Z",
          },
          readAt: undefined,
          createdAt: new Date("2026-10-01T03:00:00.000Z"),
        },
        {
          id: "22222222-2222-4222-8222-222222222222",
          type: "plan_expired",
          metadata: {},
          readAt: new Date("2026-10-02T03:00:00.000Z"),
          createdAt: new Date("2026-09-01T03:00:00.000Z"),
        },
      ],
      totalPages: 3,
      currentPage: 2,
    });
    mockCountUnread.mockResolvedValue(4);

    const response = await handleReadNotifications(
      new Request(`${URL_BASE}?page=2`),
    );

    expect(mockList).toHaveBeenCalledWith("me", 2);
    expect(mockCountUnread).toHaveBeenCalledWith("me");
    expect(await response.json()).toEqual({
      items: [
        {
          id: NOTIFICATION_ID,
          type: "purchase_completed",
          // 文面に使わないプランの名前は載せない
          metadata: { kind: "pass", expiresAt: "2026-10-31T03:00:00.000Z" },
          createdAt: "2026-10-01T03:00:00.000Z",
        },
        {
          id: "22222222-2222-4222-8222-222222222222",
          type: "plan_expired",
          metadata: {},
          readAt: "2026-10-02T03:00:00.000Z",
          createdAt: "2026-09-01T03:00:00.000Z",
        },
      ],
      page: 2,
      totalPages: 3,
      unreadCount: 4,
    });
  });

  it("ページの指定が無い・不正なら 1 ページ目", async () => {
    await handleReadNotifications(new Request(`${URL_BASE}?page=abc`));

    expect(mockList).toHaveBeenCalledWith("me", 1);
  });

  it("ユーザー名を決める前は読まずに 409 usernameRequired", async () => {
    withoutUsername();

    const response = await handleReadNotifications(new Request(URL_BASE));

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "usernameRequired" });
    expect(mockList).not.toHaveBeenCalled();
  });

  it("認証を通らなければ読まずにその応答を返す", async () => {
    mockAuthorizeMobileRequest.mockResolvedValue({
      ok: false,
      response: Response.json({ error: "unauthorized" }, { status: 401 }),
    });

    const response = await handleReadNotifications(new Request(URL_BASE));

    expect(response.status).toBe(401);
    expect(mockList).not.toHaveBeenCalled();
  });

  it("一覧と未読数の回数制限の枠はアプリの読み取り用", async () => {
    await handleReadNotifications(new Request(URL_BASE));

    expect(mockAuthorizeMobileRequest).toHaveBeenCalledWith(
      expect.any(Request),
      "readMobileNotifications",
    );
  });
});

describe("handleReadUnreadAnnouncements", () => {
  const ANNOUNCEMENTS_URL = `${URL_BASE}/announcements`;

  it("本人の未読のお知らせの slug を返す", async () => {
    mockListUnreadAnnouncements.mockResolvedValue(["maintenance"]);

    const response = await handleReadUnreadAnnouncements(
      new Request(`${ANNOUNCEMENTS_URL}?locale=en`),
    );

    expect(mockListUnreadAnnouncements).toHaveBeenCalledWith("me", "en");
    expect(await response.json()).toEqual({ unreadSlugs: ["maintenance"] });
  });

  it.each(["", "?locale=xx"])(
    "言語の指定が無い・未対応（%s）なら ja",
    async (query) => {
      await handleReadUnreadAnnouncements(
        new Request(`${ANNOUNCEMENTS_URL}${query}`),
      );

      expect(mockListUnreadAnnouncements).toHaveBeenCalledWith("me", "ja");
    },
  );

  it("ユーザー名を決める前は読まずに 409 usernameRequired", async () => {
    withoutUsername();

    const response = await handleReadUnreadAnnouncements(
      new Request(ANNOUNCEMENTS_URL),
    );

    expect(response.status).toBe(409);
    expect(mockListUnreadAnnouncements).not.toHaveBeenCalled();
  });

  it("回数制限の枠は通知の一覧と分ける", async () => {
    await handleReadUnreadAnnouncements(new Request(ANNOUNCEMENTS_URL));

    expect(mockAuthorizeMobileRequest).toHaveBeenCalledWith(
      expect.any(Request),
      "readMobileUnreadAnnouncements",
    );
  });
});

describe("handleMarkNotificationsRead", () => {
  it("id を送ると本人のその 1 件を既読にする", async () => {
    const response = await handleMarkNotificationsRead(
      postRead({ id: NOTIFICATION_ID }),
    );

    expect(mockMarkOne).toHaveBeenCalledWith("me", NOTIFICATION_ID);
    expect(mockMarkAll).not.toHaveBeenCalled();
    expect(await response.json()).toEqual({ success: true });
  });

  it("all を送ると本人の未読をすべて既読にする", async () => {
    const response = await handleMarkNotificationsRead(postRead({ all: true }));

    expect(mockMarkAll).toHaveBeenCalledWith("me");
    expect(mockMarkOne).not.toHaveBeenCalled();
    // ストアに出ている版のアプリが送る。お知らせの未読はその版の画面に無い
    expect(mockMarkAllAnnouncements).not.toHaveBeenCalled();
    expect(await response.json()).toEqual({ success: true });
  });

  it("announcement を送るとその slug のお知らせを既読にする", async () => {
    const response = await handleMarkNotificationsRead(
      postRead({ announcement: "maintenance" }),
    );

    expect(mockMarkAnnouncement).toHaveBeenCalledWith("me", "maintenance");
    expect(mockMarkAll).not.toHaveBeenCalled();
    expect(await response.json()).toEqual({ success: true });
  });

  it("最長の slug も本文の上限に収まる", async () => {
    const slug = "a".repeat(255);

    const response = await handleMarkNotificationsRead(
      postRead({ announcement: slug }),
    );

    expect(response.status).toBe(200);
    expect(mockMarkAnnouncement).toHaveBeenCalledWith("me", slug);
  });

  it.each([
    [{ allAnnouncements: true, locale: "en" }, "en"],
    [{ allAnnouncements: true }, "ja"],
  ])("%j は %s の一覧のお知らせをすべて既読にする", async (body, locale) => {
    const response = await handleMarkNotificationsRead(postRead(body));

    expect(mockMarkAllAnnouncements).toHaveBeenCalledWith("me", locale);
    expect(mockMarkAll).not.toHaveBeenCalled();
    expect(await response.json()).toEqual({ success: true });
  });

  it("回数制限の枠は web の既読化と共有する", async () => {
    await handleMarkNotificationsRead(postRead({ all: true }));

    expect(mockAuthorizeMobileRequest).toHaveBeenCalledWith(
      expect.any(Request),
      "markNotificationsRead",
    );
  });

  it.each([
    ["UUID でない id", { id: "not-a-uuid" }],
    ["all が true でない", { all: false }],
    ["空の本文", {}],
    ["空の slug", { announcement: "" }],
    ["長すぎる slug", { announcement: "a".repeat(256) }],
    ["未対応の言語", { allAnnouncements: true, locale: "xx" }],
  ])("%s は既読にせずに 400", async (_, body) => {
    const response = await handleMarkNotificationsRead(postRead(body));

    expect(response.status).toBe(400);
    expect(mockMarkOne).not.toHaveBeenCalled();
    expect(mockMarkAll).not.toHaveBeenCalled();
    expect(mockMarkAnnouncement).not.toHaveBeenCalled();
    expect(mockMarkAllAnnouncements).not.toHaveBeenCalled();
  });

  it("ユーザー名を決める前は既読にせずに 409 usernameRequired", async () => {
    withoutUsername();

    const response = await handleMarkNotificationsRead(postRead({ all: true }));

    expect(response.status).toBe(409);
    expect(mockMarkAll).not.toHaveBeenCalled();
  });

  it("既読化に失敗したら 500 serverError", async () => {
    mockMarkOne.mockRejectedValue(new Error("db down"));

    const response = await handleMarkNotificationsRead(
      postRead({ id: NOTIFICATION_ID }),
    );

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "serverError" });
  });
});
