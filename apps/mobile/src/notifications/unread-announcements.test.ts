import { describe, expect, it } from "vitest";

import {
  forgetAnnouncementRead,
  getUnreadAnnouncements,
  noteAllAnnouncementsRead,
  noteAnnouncementRead,
  publishUnreadAnnouncements,
} from "./unread-announcements";

describe("未読のお知らせのストア", () => {
  it("読んだ slug を返す。別のユーザーには空", () => {
    publishUnreadAnnouncements("user-a", ["maintenance", "new-lesson"]);

    expect(getUnreadAnnouncements("user-a")).toEqual([
      "maintenance",
      "new-lesson",
    ]);
    expect(getUnreadAnnouncements("user-b")).toEqual([]);
    expect(getUnreadAnnouncements(undefined)).toEqual([]);
  });

  it("空を返す間は同じ参照を返す（購読する部品を描き直し続けさせない）", () => {
    expect(getUnreadAnnouncements("user-none")).toBe(
      getUnreadAnnouncements(undefined),
    );
  });

  it("端末で既読にした slug は、追い越した読み直しでも未読に戻らない", () => {
    publishUnreadAnnouncements("user-c", ["maintenance", "new-lesson"]);

    noteAnnouncementRead("user-c", "maintenance");
    expect(getUnreadAnnouncements("user-c")).toEqual(["new-lesson"]);

    // 既読化の通信より先に着いた読み直し（まだ未読のまま）
    publishUnreadAnnouncements("user-c", ["maintenance", "new-lesson"]);
    expect(getUnreadAnnouncements("user-c")).toEqual(["new-lesson"]);
  });

  it("未読を読む前に開いたお知らせも、後から読んだ未読に入らない", () => {
    noteAnnouncementRead("user-d", "maintenance");
    publishUnreadAnnouncements("user-d", ["maintenance", "new-lesson"]);

    expect(getUnreadAnnouncements("user-d")).toEqual(["new-lesson"]);
  });

  it("既読化が届かなければ、次に読み直したときに未読へ戻る", () => {
    publishUnreadAnnouncements("user-e", ["maintenance"]);
    noteAnnouncementRead("user-e", "maintenance");

    forgetAnnouncementRead("user-e", "maintenance");
    expect(getUnreadAnnouncements("user-e")).toEqual([]);

    publishUnreadAnnouncements("user-e", ["maintenance"]);
    expect(getUnreadAnnouncements("user-e")).toEqual(["maintenance"]);
  });

  it("すべて既読にすると、追い越した読み直しでも戻らず、後から届いたものだけが未読になる", () => {
    publishUnreadAnnouncements("user-f", ["maintenance", "new-lesson"]);

    noteAllAnnouncementsRead("user-f");
    expect(getUnreadAnnouncements("user-f")).toEqual([]);

    publishUnreadAnnouncements("user-f", ["ranking", "maintenance"]);
    expect(getUnreadAnnouncements("user-f")).toEqual(["ranking"]);
  });
});
