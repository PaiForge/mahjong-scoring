// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryChain } from "@/test/drizzle-mock";
const mocks = vi.hoisted(() => ({
  actor: vi.fn(),
  transaction: vi.fn(),
  audit: vi.fn(),
}));
vi.mock("../../_lib/auth", () => ({ requireAdminActor: mocks.actor }));
vi.mock("../../_lib/content-action", async (original) => ({
  ...(await original<object>()),
  recordContentAction: mocks.audit,
}));
vi.mock("@/lib/db", async () => ({
  ...(await import("@/lib/db/schema")),
  db: { transaction: mocks.transaction },
}));
vi.mock("next/cache", async () => await import("@/test/next-cache-mock"));
vi.mock("@/lib/log-error", () => ({ logExternalError: vi.fn() }));
import { mockRevalidatePath } from "@/test/next-cache-mock";
import { setDailyProblemVisibility } from "./set-daily-problem-visibility";

const input = {
  day: "2026-11-18",
  tableFormat: "yonma",
  hidden: true,
  reason: "Scoring requires review",
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.actor.mockResolvedValue({ actorId: "admin", ipAddress: "127.0.0.1" });
});
describe("daily problem visibility", () => {
  it("requires admin permission before reading or writing", async () => {
    mocks.actor.mockResolvedValue({ error: "unauthorized" });
    expect(await setDailyProblemVisibility(input)).toEqual({
      error: "unauthorized",
    });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it.each([
    { ...input, reason: " " },
    { ...input, day: "2026-02-30" },
    { ...input, hidden: "yes" },
    { ...input, tableFormat: "gonma" },
    { ...input, tableFormat: undefined },
  ])("rejects invalid input", async (value) => {
    expect(await setDailyProblemVisibility(value)).toEqual({
      error: "invalidInput",
    });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it.each([true, false])(
    "locks the day and audits publication changes: %s",
    async (hidden) => {
      const select = createQueryChain([
        { day: input.day, withheldReason: "old reason" },
      ]);
      const update = createQueryChain([]);
      const tx = { select: select.select, update: update.update };
      mocks.transaction.mockImplementation((body) => body(tx));
      expect(await setDailyProblemVisibility({ ...input, hidden })).toEqual({
        success: true,
      });
      expect(select.for).toHaveBeenCalledWith("update");
      expect(update.set).toHaveBeenCalledWith({
        withheldReason: hidden ? input.reason : null,
      });
      expect(mocks.audit).toHaveBeenCalledWith(
        tx,
        expect.objectContaining({
          target: { type: "daily_problem", key: input.day },
          metadata: {
            reason: input.reason,
            before: "old reason",
            after: hidden ? input.reason : null,
          },
        }),
      );
      expect(mockRevalidatePath).toHaveBeenCalledWith("/en/daily-problem");
      expect(mockRevalidatePath).toHaveBeenCalledWith("/ja/dashboard");
    },
  );
  it("records which table format was changed for a three-player problem", async () => {
    const select = createQueryChain([{ day: input.day, withheldReason: null }]);
    const update = createQueryChain([]);
    const tx = { select: select.select, update: update.update };
    mocks.transaction.mockImplementation((body) => body(tx));
    expect(
      await setDailyProblemVisibility({ ...input, tableFormat: "sanma" }),
    ).toEqual({ success: true });
    // 四麻の同じ日の操作と、監査ログの対象で見分けられる
    expect(mocks.audit).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        target: { type: "daily_problem", key: `${input.day}:sanma` },
      }),
    );
    expect(mockRevalidatePath).toHaveBeenCalledWith("/en/daily-problem/sanma");
  });
  it("does not manufacture a problem for a missing day", async () => {
    const select = createQueryChain([]);
    mocks.transaction.mockImplementation((body) =>
      body({ select: select.select }),
    );
    expect(await setDailyProblemVisibility(input)).toEqual({
      error: "notFound",
    });
    expect(mocks.audit).not.toHaveBeenCalled();
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });
  it("treats failure of the audit transaction as failure of the change", async () => {
    mocks.transaction.mockRejectedValue(new Error("audit unavailable"));
    expect(await setDailyProblemVisibility(input)).toEqual({
      error: "saveFailed",
    });
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });
});
