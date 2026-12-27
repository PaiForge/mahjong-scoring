import { beforeEach, describe, expect, it, vi } from "vitest";

import { callMobileApi, jsonResponse } from "../test/api-client-mock";

// api-client は React Native を読むので置き換える
vi.mock(
  "../auth/api-client",
  async () => await import("../test/api-client-mock"),
);

import { markAnnouncementRead } from "./mark-announcement-read";
import {
  getUnreadAnnouncements,
  publishUnreadAnnouncements,
} from "./unread-announcements";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("markAnnouncementRead", () => {
  it("通信を待たずに未読から外し、本人の名義で既読にする", async () => {
    callMobileApi.mockResolvedValue(jsonResponse(200, { success: true }));
    publishUnreadAnnouncements("user-a", ["maintenance", "new-lesson"]);

    const marking = markAnnouncementRead("user-a", "maintenance");
    expect(getUnreadAnnouncements("user-a")).toEqual(["new-lesson"]);
    await marking;

    expect(callMobileApi).toHaveBeenCalledWith(
      "/api/mobile/v1/notifications/read",
      {
        method: "POST",
        body: { announcement: "maintenance" },
        asUser: "user-a",
      },
    );
  });

  it("届かなければ、次に読み直したときに未読へ戻る", async () => {
    callMobileApi.mockResolvedValue("network");
    publishUnreadAnnouncements("user-b", ["maintenance"]);

    await markAnnouncementRead("user-b", "maintenance");
    publishUnreadAnnouncements("user-b", ["maintenance"]);

    expect(getUnreadAnnouncements("user-b")).toEqual(["maintenance"]);
  });
});
