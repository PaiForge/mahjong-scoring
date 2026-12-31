import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  ADMIN_ACTOR_ID,
  ADMIN_CLIENT_IP,
  mockRecordModerationAction,
  mockRevalidatePath,
  mockRevalidateTag,
  mockTransaction,
  setupAdminActor,
  setupNotAdmin,
} from "@/test/admin-action-mocks";

const { mockRemoveChallengeResult, mockExpireLeaderboardBoardCache } =
  vi.hoisted(() => ({
    mockRemoveChallengeResult: vi.fn(),
    mockExpireLeaderboardBoardCache: vi.fn(),
  }));

vi.mock("next/cache", async () => await import("@/test/admin-action-mocks"));
vi.mock("@/lib/db", () => import("@/test/admin-action-db-mock"));
vi.mock("@/lib/db/remove-challenge-result", () => ({
  removeChallengeResult: mockRemoveChallengeResult,
}));
vi.mock("@/lib/db/get-exp-heatmap-data", () => ({
  expHeatmapCacheTag: (userId: string) => `exp-heatmap:${userId}`,
}));
vi.mock("@/lib/cache-tags", () => ({
  expireLeaderboardBoardCache: mockExpireLeaderboardBoardCache,
}));
vi.mock(
  "../../../_lib/auth",
  async () => await import("@/test/admin-action-mocks"),
);
vi.mock("../../../users/_lib/moderation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../users/_lib/moderation")>()),
  recordModerationAction: (await import("@/test/admin-action-mocks"))
    .mockRecordModerationAction,
}));

import { deleteChallengeResult } from "../delete-challenge-result";

const TX = { tag: "tx" };
const RESULT_ID = "11111111-2222-3333-4444-555555555555";

const REMOVED = {
  id: RESULT_ID,
  userId: "player-1",
  menuType: "jantou_fu",
  leaderboardKey: "default",
  tableFormat: "yonma",
  score: 40,
  incorrectAnswers: 0,
  timeTaken: 2,
  createdAt: new Date("2026-11-30T00:00:00Z"),
  bestBefore: { score: 40, incorrectAnswers: 0, timeTaken: 2 },
  bestAfter: { score: 12, incorrectAnswers: 1, timeTaken: 60 },
  expReversed: 120,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  setupAdminActor(TX);
  mockRemoveChallengeResult.mockResolvedValue(REMOVED);
});

describe("deleteChallengeResult", () => {
  it("管理者でなければ unauthorized で、何も書かない", async () => {
    setupNotAdmin();

    expect(await deleteChallengeResult(RESULT_ID, "理由")).toEqual({
      error: "unauthorized",
    });
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("理由が空なら invalidReason", async () => {
    expect(await deleteChallengeResult(RESULT_ID, "  ")).toEqual({
      error: "invalidReason",
    });
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("uuid の形でない id は DB に渡さず notFound", async () => {
    expect(await deleteChallengeResult("not-a-uuid", "理由")).toEqual({
      error: "notFound",
    });
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("取り除きと監査ログを同じトランザクションで書き、対象は記録の持ち主", async () => {
    expect(await deleteChallengeResult(RESULT_ID, " 速すぎる ")).toEqual({
      success: true,
    });

    expect(mockRemoveChallengeResult).toHaveBeenCalledWith(
      TX,
      RESULT_ID,
      expect.any(Date),
    );
    expect(mockRecordModerationAction).toHaveBeenCalledWith(TX, {
      actorId: ADMIN_ACTOR_ID,
      action: "delete_challenge_result",
      targetId: "player-1",
      reason: "速すぎる",
      ipAddress: ADMIN_CLIENT_IP,
      metadata: {
        challengeResultId: RESULT_ID,
        menuType: "jantou_fu",
        leaderboardKey: "default",
        tableFormat: "yonma",
        score: 40,
        incorrectAnswers: 0,
        timeTaken: 2,
        recordedAt: "2026-11-30T00:00:00.000Z",
        bestBefore: REMOVED.bestBefore,
        bestAfter: REMOVED.bestAfter,
        expReversed: 120,
      },
    });
  });

  it("取り除けたら一覧・ランキング・本人の学習ヒートマップを作り直す", async () => {
    await deleteChallengeResult(RESULT_ID, "理由");

    expect(mockRevalidatePath).toHaveBeenCalledWith("/admin/challenge-results");
    expect(mockExpireLeaderboardBoardCache).toHaveBeenCalledWith({
      menuType: "jantou_fu",
      variant: "default",
      tableFormat: "yonma",
    });
    expect(mockRevalidateTag).toHaveBeenCalledWith("exp-heatmap:player-1", {
      expire: 0,
    });
  });

  it("EXP を取り消さなかったらヒートマップは作り直さない", async () => {
    mockRemoveChallengeResult.mockResolvedValue({ ...REMOVED, expReversed: 0 });

    await deleteChallengeResult(RESULT_ID, "理由");

    expect(mockRevalidateTag).not.toHaveBeenCalled();
  });

  it("有効な記録が無い（存在しない・取り除き済み）なら notFound で、監査ログを書かない", async () => {
    mockRemoveChallengeResult.mockResolvedValue(null);

    expect(await deleteChallengeResult(RESULT_ID, "理由")).toEqual({
      error: "notFound",
    });
    expect(mockRecordModerationAction).not.toHaveBeenCalled();
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });

  it("書き込みに失敗したら deleteFailed", async () => {
    mockRemoveChallengeResult.mockRejectedValue(new Error("db down"));

    expect(await deleteChallengeResult(RESULT_ID, "理由")).toEqual({
      error: "deleteFailed",
    });
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });
});
