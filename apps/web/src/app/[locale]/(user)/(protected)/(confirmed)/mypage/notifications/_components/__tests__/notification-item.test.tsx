import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const { mockMarkRead, locale } = vi.hoisted(() => ({
  mockMarkRead: vi.fn(),
  locale: { current: "ja" as "ja" | "en" },
}));

vi.mock("next-intl", async () => ({
  ...(await import("@/test/intl-mock")),
  useLocale: () => locale.current,
}));
vi.mock("next/link", async () => await import("@/test/next-link-mock"));
vi.mock("../../_actions/mark-read", () => ({
  markNotificationReadAction: mockMarkRead,
}));

import { NOTIFICATIONS_READ_EVENT } from "@/lib/notifications/read-event";
import type { NotificationListItem } from "@/lib/notifications/queries";

import { NotificationItem } from "../notification-item";

function item(
  overrides: Partial<NotificationListItem> = {},
): NotificationListItem {
  return {
    id: "n1",
    type: "purchase_completed",
    metadata: { kind: "lifetime" },
    readAt: undefined,
    createdAt: new Date("2026-10-01T03:00:00Z"),
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  locale.current = "ja";
  mockMarkRead.mockResolvedValue({ success: true });
});

describe("NotificationItem", () => {
  it("文面の辞書キーと日時を出し、プラン状況へのリンクになる", () => {
    render(
      <ul>
        <NotificationItem notification={item()} />
      </ul>,
    );

    expect(
      screen.getByText("messages.purchaseCompletedLifetime"),
    ).toBeDefined();
    expect(screen.getByText("2026/10/01 12:00")).toBeDefined();
    expect(screen.getByRole("link").getAttribute("href")).toBe("/mypage/plan");
  });

  it("英語のページでは日時を英語の書式（時刻は JST で「JST」を添える）にし、英語のプラン状況へ張る", () => {
    locale.current = "en";
    render(
      <ul>
        <NotificationItem notification={item()} />
      </ul>,
    );

    // ICU の版によって PM の前が狭い空白（U+202F）になるので \s で受ける
    expect(screen.getByText(/^Oct 1, 2026, 12:00\sPM JST$/)).toBeDefined();
    expect(screen.getByRole("link").getAttribute("href")).toBe(
      "/en/mypage/plan",
    );
  });

  it("未読は点を出し、押すと既読にしてベルに知らせる", async () => {
    const listener = vi.fn();
    window.addEventListener(NOTIFICATIONS_READ_EVENT, listener);
    render(
      <ul>
        <NotificationItem notification={item()} />
      </ul>,
    );

    expect(screen.getByRole("img", { name: "unread" })).toBeDefined();
    fireEvent.click(screen.getByRole("link"));

    expect(mockMarkRead).toHaveBeenCalledWith("n1");
    await waitFor(() => expect(listener).toHaveBeenCalledTimes(1));
    window.removeEventListener(NOTIFICATIONS_READ_EVENT, listener);
  });

  it.each([
    ["失敗を返した", () => Promise.resolve({ error: "markFailed" })],
    ["例外で落ちた", () => Promise.reject(new Error("network"))],
  ])("既読化が%sときは点を戻し、ベルに知らせない", async (_label, mark) => {
    mockMarkRead.mockImplementation(mark);
    const listener = vi.fn();
    window.addEventListener(NOTIFICATIONS_READ_EVENT, listener);
    render(
      <ul>
        <NotificationItem notification={item()} />
      </ul>,
    );

    fireEvent.click(screen.getByRole("link"));

    await waitFor(() =>
      expect(screen.getByRole("img", { name: "unread" })).toBeDefined(),
    );
    expect(listener).not.toHaveBeenCalled();
    window.removeEventListener(NOTIFICATIONS_READ_EVENT, listener);
  });

  it("既読は点を出さず、押しても既読化を呼ばない", () => {
    render(
      <ul>
        <NotificationItem
          notification={item({ readAt: new Date("2026-10-02T00:00:00Z") })}
        />
      </ul>,
    );

    expect(screen.queryByRole("img", { name: "unread" })).toBeNull();
    fireEvent.click(screen.getByRole("link"));
    expect(mockMarkRead).not.toHaveBeenCalled();
  });

  it("登録に無い種別は汎用の文面で、押せない行として出す", () => {
    render(
      <ul>
        <NotificationItem notification={item({ type: "follow" })} />
      </ul>,
    );

    expect(screen.getByText("messages.unknown")).toBeDefined();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
