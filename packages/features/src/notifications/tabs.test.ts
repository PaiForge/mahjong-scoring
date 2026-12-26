import { describe, expect, it } from "vitest";

import { messages as en } from "@mahjong-scoring/messages/en";
import { messages as ja } from "@mahjong-scoring/messages/ja";
import {
  DEFAULT_NOTIFICATION_TAB,
  NOTIFICATION_TABS,
  isNotificationTab,
} from "./tabs";

describe("通知のタブ", () => {
  it("「あなた宛て」が先頭で、開いたときのタブになる", () => {
    expect(NOTIFICATION_TABS).toEqual(["personal", "announcements"]);
    expect(DEFAULT_NOTIFICATION_TAB).toBe(NOTIFICATION_TABS[0]);
  });

  it.each(NOTIFICATION_TABS)("%s の名前が両方の辞書にある", (tab) => {
    expect(isNotificationTab(tab)).toBe(true);
    expect(ja.notifications.tabs[tab]).toBeTruthy();
    expect(en.notifications.tabs[tab]).toBeTruthy();
  });

  it.each(["", "all", undefined, ["personal"]])(
    "%j はタブではない",
    (value) => {
      expect(isNotificationTab(value)).toBe(false);
    },
  );
});
