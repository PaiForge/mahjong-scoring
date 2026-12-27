import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { NOTIFICATIONS_READ_EVENT } from "@/lib/notifications/read-event";
import { useAuth as mockUseAuth } from "@/test/auth-context-mock";

const { mockAction, mockRefresh } = vi.hoisted(() => ({
  mockAction: vi.fn(),
  mockRefresh: vi.fn(),
}));

vi.mock(
  "@/app/_contexts/auth-context",
  async () => await import("@/test/auth-context-mock"),
);
vi.mock("next/navigation", () => {
  const router = { refresh: mockRefresh };
  return { useRouter: () => router };
});
vi.mock("../_actions/mark-announcement-read", () => ({
  markAnnouncementReadAction: mockAction,
}));

import { MarkAnnouncementRead } from "./mark-announcement-read";

const onRead = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  window.addEventListener(NOTIFICATIONS_READ_EVENT, onRead);
  mockUseAuth.mockReturnValue({ profile: { name: "たろう" } });
});
afterEach(() => {
  window.removeEventListener(NOTIFICATIONS_READ_EVENT, onRead);
  cleanup();
});

describe("MarkAnnouncementRead", () => {
  it("未読だったら既読にし、ベルと手元の一覧を新しくする", async () => {
    mockAction.mockResolvedValue({ success: true, marked: true });
    render(<MarkAnnouncementRead slug="update" />);

    await waitFor(() => expect(mockRefresh).toHaveBeenCalledTimes(1));
    expect(mockAction).toHaveBeenCalledWith("update");
    expect(onRead).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["もう読んでいた", { success: true, marked: false }],
    ["失敗した", { error: "markFailed" }],
  ])("%sときは何も取り直さない", async (_, result) => {
    mockAction.mockResolvedValue(result);
    render(<MarkAnnouncementRead slug="update" />);

    await waitFor(() => expect(mockAction).toHaveBeenCalled());
    await Promise.resolve();
    expect(mockRefresh).not.toHaveBeenCalled();
    expect(onRead).not.toHaveBeenCalled();
  });

  it("プロフィールの無い人（ゲスト・仮登録）では送らない", () => {
    mockUseAuth.mockReturnValue({ profile: undefined });
    render(<MarkAnnouncementRead slug="update" />);
    expect(mockAction).not.toHaveBeenCalled();
  });
});
