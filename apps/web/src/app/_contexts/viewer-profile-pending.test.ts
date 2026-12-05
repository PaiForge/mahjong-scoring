import { describe, expect, it } from "vitest";

import { isViewerProfilePending } from "./viewer-profile-pending";

const USER = { id: "u1" };

describe("isViewerProfilePending", () => {
  it("認証の解決中は未確定", () => {
    expect(
      isViewerProfilePending({
        user: null,
        isLoading: true,
        isProfileLoading: false,
      }),
    ).toBe(true);
  });

  it("ログイン済みでプロフィールの取得中は未確定", () => {
    expect(
      isViewerProfilePending({
        user: USER,
        isLoading: false,
        isProfileLoading: true,
      }),
    ).toBe(true);
  });

  it("未ログインと決まればプロフィールを待たない", () => {
    expect(
      isViewerProfilePending({
        user: null,
        isLoading: false,
        isProfileLoading: true,
      }),
    ).toBe(false);
  });

  it("ログイン済みでプロフィールが届けば確定", () => {
    expect(
      isViewerProfilePending({
        user: USER,
        isLoading: false,
        isProfileLoading: false,
      }),
    ).toBe(false);
  });
});
