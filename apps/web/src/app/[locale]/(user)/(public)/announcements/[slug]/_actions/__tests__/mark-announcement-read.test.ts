import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockGuard, mockMark } = vi.hoisted(() => ({
  mockGuard: vi.fn(),
  mockMark: vi.fn(),
}));

vi.mock("@/lib/action-guard", () => ({ guardUserAction: mockGuard }));
vi.mock("@/lib/notifications/announcements", () => ({
  markAnnouncementRead: mockMark,
}));

import { markAnnouncementReadAction } from "../mark-announcement-read";

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mockGuard.mockResolvedValue({ user: { id: "u1" } });
});

describe("markAnnouncementReadAction", () => {
  it.each([true, false])(
    "本人の未読を消し、未読だったか（%s）を返す",
    async (marked) => {
      mockMark.mockResolvedValue(marked);
      expect(await markAnnouncementReadAction("update")).toEqual({
        success: true,
        marked,
      });
      expect(mockGuard).toHaveBeenCalledWith("markNotificationsRead");
      expect(mockMark).toHaveBeenCalledWith("u1", "update");
    },
  );

  it.each(["", "a".repeat(256)])(
    "slug の長さが範囲外ならガードより前に弾く",
    async (slug) => {
      expect(await markAnnouncementReadAction(slug)).toEqual({
        error: "invalidSlug",
      });
      expect(mockGuard).not.toHaveBeenCalled();
    },
  );

  it("ガードのエラーをそのまま返す", async () => {
    mockGuard.mockResolvedValue({ error: "unauthorized" });
    expect(await markAnnouncementReadAction("update")).toEqual({
      error: "unauthorized",
    });
    expect(mockMark).not.toHaveBeenCalled();
  });

  it("DB が失敗したら markFailed でログを残す", async () => {
    mockMark.mockRejectedValue(new Error("down"));
    expect(await markAnnouncementReadAction("update")).toEqual({
      error: "markFailed",
    });
    expect(console.error).toHaveBeenCalled();
  });
});
