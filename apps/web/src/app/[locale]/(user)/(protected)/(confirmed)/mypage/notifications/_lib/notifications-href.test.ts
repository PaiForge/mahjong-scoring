import { describe, expect, it } from "vitest";

import { notificationsPageHref } from "./notifications-href";

describe("notificationsPageHref", () => {
  it.each([
    ["personal", 1, "ja", "/mypage/notifications"],
    ["personal", 2, "ja", "/mypage/notifications?page=2"],
    ["announcements", 1, "ja", "/mypage/notifications?tab=announcements"],
    [
      "announcements",
      3,
      "ja",
      "/mypage/notifications?tab=announcements&page=3",
    ],
    ["personal", 1, "en", "/en/mypage/notifications"],
    [
      "announcements",
      2,
      "en",
      "/en/mypage/notifications?tab=announcements&page=2",
    ],
  ] as const)("%s の %i ページ目（%s）は %s", (tab, page, locale, expected) => {
    expect(notificationsPageHref(tab, page, locale)).toBe(expected);
  });
});
