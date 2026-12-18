/**
 * プロフィール更新アクションのキャッシュ失効テスト
 *
 * @description
 * ランキングは 5 分キャッシュされ、その行に表示名を含む。更新したのに一覧だけ
 * 古い名前を出し続ける状態を作らないよう、成功時にタグを捨てることを固定する。
 * 逆に、書き込みが起きなかったとき（バリデーション失敗・DB 失敗）に捨てないことも
 * 押さえる（無関係な purge でランキングのキャッシュを空にしないため）。
 * あわせて、現行版の利用規約への同意の行が無いアカウントには書かせないことを固定する。
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockUpdate, mockRequireCurrentTermsAcceptance } = vi.hoisted(() => ({
  mockUpdate: vi.fn(),
  mockRequireCurrentTermsAcceptance: vi.fn(),
}));

vi.mock("next/cache", async () => await import("@/test/next-cache-mock"));

vi.mock("@/lib/rate-limit-ip", async () => await import("@/test/auth-mocks"));

vi.mock("@/lib/auth", async () => await import("@/test/auth-mocks"));

vi.mock(
  "@/lib/activity-log",
  async () => await import("@/test/activity-log-mock"),
);

vi.mock("@/lib/db", async () => ({
  db: { update: mockUpdate },
  profiles: (await import("@/test/schema-mock")).profiles,
}));

// 退会と直列にする書き込みの枠は、退会が無い状態（そのまま書く）として通す
vi.mock("@/lib/users/account-write-lock", async () =>
  (await import("@/test/account-write-lock-mock")).passThroughAccountWrite({
    update: mockUpdate,
  }),
);

// 同意の判定は DB を読むので差し替える。既定は同意あり（beforeEach）
vi.mock("@/lib/legal/terms-acceptance", () => ({
  requireCurrentTermsAcceptance: mockRequireCurrentTermsAcceptance,
}));

vi.mock("drizzle-orm", async () => await import("@/test/drizzle-orm-mock"));

import { mockRevalidateTag } from "@/test/next-cache-mock";
import { createQueryChain } from "@/test/drizzle-mock";
import { AUTHENTICATED_USER, setupAuthorized } from "@/test/auth-mocks";
import { LEADERBOARD_CACHE_TAG } from "@/lib/cache-tags";

import { updateProfile } from "../update-profile";

const VALID_INPUT = {
  displayName: "たろう",
  bio: "",
  xUsername: "",
  instagramUsername: "",
  youtubeHandle: "",
};

beforeEach(() => {
  vi.clearAllMocks();
  setupAuthorized();
  mockUpdate.mockReturnValue(createQueryChain(undefined));
  mockRequireCurrentTermsAcceptance.mockResolvedValue(null);
});

describe("updateProfile", () => {
  it("更新に成功したらランキングのキャッシュを捨てる", async () => {
    const result = await updateProfile(VALID_INPUT);

    expect(result).toEqual({ success: true });
    expect(mockRevalidateTag).toHaveBeenCalledWith(
      LEADERBOARD_CACHE_TAG,
      "max",
    );
  });

  it("バリデーションに失敗したらキャッシュを捨てない", async () => {
    const result = await updateProfile({
      ...VALID_INPUT,
      displayName: "あ".repeat(1000),
    });

    expect("error" in result).toBe(true);
    expect(mockRevalidateTag).not.toHaveBeenCalled();
  });

  it("DB 更新に失敗したらキャッシュを捨てない", async () => {
    mockUpdate.mockImplementation(() => {
      throw new Error("db down");
    });

    const result = await updateProfile(VALID_INPUT);

    expect(result).toEqual({ error: "updateFailed" });
    expect(mockRevalidateTag).not.toHaveBeenCalled();
  });

  it("同意の行が無ければ書かずに termsAcceptanceRequired を返す", async () => {
    mockRequireCurrentTermsAcceptance.mockResolvedValue({
      error: "termsAcceptanceRequired",
    });

    const result = await updateProfile(VALID_INPUT);

    expect(result).toEqual({ error: "termsAcceptanceRequired" });
    expect(mockRequireCurrentTermsAcceptance).toHaveBeenCalledWith(
      AUTHENTICATED_USER.id,
    );
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockRevalidateTag).not.toHaveBeenCalled();
  });

  // Server Action は任意の本文で呼べる。引数の型は約束でしかない
  it.each([
    ["null", null],
    ["文字列でない項目", { ...VALID_INPUT, bio: { length: 1 } }],
    ["欠けた項目", { displayName: "x" }],
    ["長すぎる項目", { ...VALID_INPUT, bio: "x".repeat(2001) }],
  ])("型どおりでない入力（%s）は投げずに updateFailed", async (_, input) => {
    expect(await updateProfile(input as never)).toEqual({
      error: "updateFailed",
    });
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});
