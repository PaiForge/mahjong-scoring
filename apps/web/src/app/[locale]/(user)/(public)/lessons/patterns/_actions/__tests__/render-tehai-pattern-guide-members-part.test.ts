import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockGetOptionalUser } = vi.hoisted(() => ({
  mockGetOptionalUser: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ getOptionalUser: mockGetOptionalUser }));

const { renderTehaiPatternGuideMembersPart } =
  await import("../render-tehai-pattern-guide-members-part");

describe("renderTehaiPatternGuideMembersPart", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetOptionalUser.mockResolvedValue({ id: "user-1" });
  });

  it("未ログインには何も返さない", async () => {
    mockGetOptionalUser.mockResolvedValue(undefined);
    for (const placement of ["page", "digest"]) {
      expect(
        await renderTehaiPatternGuideMembersPart("pinfu-kuzure", placement),
      ).toBeUndefined();
    }
  });

  it("会員には出し先ごとの中身を返す", async () => {
    for (const placement of ["page", "digest"]) {
      expect(
        await renderTehaiPatternGuideMembersPart("pinfu-kuzure", placement),
      ).toBeDefined();
    }
  });

  it("知らないキー・出し先には何も返さない", async () => {
    for (const [key, placement] of [
      ["no-such-pattern", "page"],
      ["toString", "page"],
      ["pinfu-kuzure", "toString"],
    ]) {
      expect(
        await renderTehaiPatternGuideMembersPart(key, placement),
      ).toBeUndefined();
    }
  });
});
