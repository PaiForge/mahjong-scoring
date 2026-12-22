import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockGuard, mockClear } = vi.hoisted(() => ({
  mockGuard: vi.fn(),
  mockClear: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/action-guard", () => ({ guardUserAction: mockGuard }));
vi.mock("@/lib/yaku-answers/store", () => ({ clearYakuAnswers: mockClear }));

import { clearYakuAnswersAction } from "./clear-yaku-answers";

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mockGuard.mockResolvedValue({ user: { id: "u1" } });
  mockClear.mockResolvedValue(undefined);
});

describe("clearYakuAnswersAction", () => {
  it("ガードのエラー（未認証・BAN・レート制限）をそのまま返し、何も消さない", async () => {
    mockGuard.mockResolvedValue({ error: "unauthorized" });
    expect(await clearYakuAnswersAction()).toEqual({ error: "unauthorized" });
    expect(mockClear).not.toHaveBeenCalled();
  });

  it("本人のユーザー ID の記録だけを消す", async () => {
    expect(await clearYakuAnswersAction()).toEqual({ success: true });
    expect(mockGuard).toHaveBeenCalledWith("clearYakuAnswers");
    expect(mockClear).toHaveBeenCalledWith("u1");
  });

  it("DB が失敗したら clearFailed でログを残す", async () => {
    mockClear.mockRejectedValue(new Error("down"));
    expect(await clearYakuAnswersAction()).toEqual({ error: "clearFailed" });
    expect(console.error).toHaveBeenCalled();
  });
});
