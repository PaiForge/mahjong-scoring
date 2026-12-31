import { describe, expect, it, vi, beforeEach } from "vitest";

const {
  mockInsert,
  mockFirstValues,
  mockFirstReturning,
  mockSecondValues,
  mockOnConflictDoUpdate,
  mockTransaction,
  mockGrantChallengeExp,
  mockRevalidateTag,
} = vi.hoisted(() => ({
  mockInsert: vi.fn(),
  mockFirstValues: vi.fn(),
  mockFirstReturning: vi.fn(),
  mockSecondValues: vi.fn(),
  mockOnConflictDoUpdate: vi.fn(),
  mockTransaction: vi.fn(),
  mockGrantChallengeExp: vi.fn(),
  mockRevalidateTag: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidateTag: mockRevalidateTag,
  unstable_cache: <T extends (...args: unknown[]) => unknown>(fn: T): T => fn,
}));

vi.mock("../index", () => ({
  db: {
    transaction: mockTransaction,
  },
}));

vi.mock("../schema", async () => await import("@/test/schema-mock"));

vi.mock("../save-exp", () => ({
  grantChallengeExp: mockGrantChallengeExp,
}));

vi.mock("../get-exp-heatmap-data", () => ({
  expHeatmapCacheTag: (userId: string) => `exp-heatmap:${userId}`,
  getExpHeatmapData: vi.fn(),
}));

vi.mock("drizzle-orm", async () => await import("@/test/drizzle-orm-mock"));

import type { ChallengeResultInput } from "../save-challenge-result";
import { saveChallengeResult } from "../save-challenge-result";

const validInput: ChallengeResultInput = {
  userId: "user-123",
  menuType: "jantou_fu",
  leaderboardKey: "default",
  tableFormat: "yonma",
  score: 10,
  incorrectAnswers: 2,
  timeTaken: 45,
};

/** ヒートマップのタグを捨てた呼び出しだけ */
function heatmapRevalidations(): unknown[][] {
  return mockRevalidateTag.mock.calls.filter(
    ([tag]) => typeof tag === "string" && tag.startsWith("exp-heatmap:"),
  );
}

/** ランキングのタグを捨てた呼び出しだけ */
function leaderboardRevalidations(): unknown[][] {
  return mockRevalidateTag.mock.calls.filter(
    ([tag]) => typeof tag === "string" && tag.startsWith("leaderboard"),
  );
}

describe("saveChallengeResult", () => {
  let insertCallCount: number;

  beforeEach(() => {
    vi.clearAllMocks();
    insertCallCount = 0;

    // First insert: challenge_results — chain is .values().returning([{ id }])
    mockFirstReturning.mockResolvedValue([{ id: "challenge-result-1" }]);
    mockFirstValues.mockReturnValue({ returning: mockFirstReturning });

    // Second insert: challenge_best_scores — chain is .values().onConflictDoUpdate()
    mockOnConflictDoUpdate.mockResolvedValue(undefined);
    mockSecondValues.mockReturnValue({
      onConflictDoUpdate: mockOnConflictDoUpdate,
    });

    mockInsert.mockImplementation(() => {
      insertCallCount++;
      if (insertCallCount === 1) {
        return { values: mockFirstValues };
      }
      return { values: mockSecondValues };
    });

    mockGrantChallengeExp.mockResolvedValue({
      earnedExp: 0,
      totalExp: 0,
      level: 0,
      levelUp: false,
      progressPercent: 0,
    });

    // The transaction callback receives a `tx` object
    mockTransaction.mockImplementation(
      async (
        callback: (tx: { insert: typeof mockInsert }) => Promise<unknown>,
      ) => {
        return await callback({ insert: mockInsert });
      },
    );
  });

  describe("successful save", () => {
    it("executes two inserts within a transaction", async () => {
      await saveChallengeResult(validInput);

      expect(mockTransaction).toHaveBeenCalledOnce();
      // Two inserts: one for challenge_results, one for challenge_best_scores
      expect(mockInsert).toHaveBeenCalledTimes(2);
    });

    it("inserts into challenge_results with correct values", async () => {
      await saveChallengeResult(validInput);

      const firstInsertCall = mockInsert.mock.calls[0];
      expect(firstInsertCall[0]).toMatchObject({ _name: "challenge_results" });

      expect(mockFirstValues).toHaveBeenCalledWith({
        userId: "user-123",
        menuType: "jantou_fu",
        leaderboardKey: "default",
        tableFormat: "yonma",
        score: 10,
        incorrectAnswers: 2,
        timeTaken: 45,
      });
    });

    it("inserts into challenge_best_scores with achievedAt", async () => {
      await saveChallengeResult(validInput);

      const secondInsertCall = mockInsert.mock.calls[1];
      expect(secondInsertCall[0]).toMatchObject({
        _name: "challenge_best_scores",
      });

      const secondValuesCall = mockSecondValues.mock.calls[0];
      expect(secondValuesCall[0]).toMatchObject({
        userId: "user-123",
        menuType: "jantou_fu",
        leaderboardKey: "default",
        tableFormat: "yonma",
        score: 10,
        incorrectAnswers: 2,
        timeTaken: 45,
      });
      // achievedAt should be a Date
      expect(secondValuesCall[0].achievedAt).toBeInstanceOf(Date);
    });

    it("records the given time as achievedAt", async () => {
      const now = new Date("2026-10-31T14:59:59.999Z");
      await saveChallengeResult(validInput, undefined, now);

      expect(mockSecondValues.mock.calls[0][0].achievedAt).toBe(now);
    });

    it("calls onConflictDoUpdate for the best scores upsert", async () => {
      await saveChallengeResult(validInput);

      expect(mockOnConflictDoUpdate).toHaveBeenCalledOnce();
      const upsertArg = mockOnConflictDoUpdate.mock.calls[0][0];
      // 形式を欠くと、三麻の記録が同じ人の四麻の自己ベストを書き換える
      expect(upsertArg.target).toEqual([
        "user_id",
        "menu_type",
        "leaderboard_key",
        "table_format",
      ]);
      expect(upsertArg).toHaveProperty("set");
      expect(upsertArg).toHaveProperty("setWhere");
    });

    it("calls grantChallengeExp with the inserted challengeResultId", async () => {
      await saveChallengeResult(validInput);

      expect(mockGrantChallengeExp).toHaveBeenCalledOnce();
      const [, params] = mockGrantChallengeExp.mock.calls[0];
      expect(params).toMatchObject({
        userId: "user-123",
        challengeResultId: "challenge-result-1",
        menuType: "jantou_fu",
        leaderboardKey: "default",
        tableFormat: "yonma",
        score: 10,
        incorrectAnswers: 2,
        timeTaken: 45,
      });
    });

    it("returns the inserted challengeResultId", async () => {
      const result = await saveChallengeResult(validInput);

      expect(result).toEqual({ challengeResultId: "challenge-result-1" });
    });
  });

  describe("heatmap cache invalidation", () => {
    it("revalidates the per-user heatmap tag when EXP is granted", async () => {
      mockGrantChallengeExp.mockResolvedValueOnce({
        earnedExp: 50,
        totalExp: 200,
        level: 2,
        levelUp: false,
        progressPercent: 40,
      });

      await saveChallengeResult(validInput);

      expect(heatmapRevalidations()).toHaveLength(1);
      expect(mockRevalidateTag).toHaveBeenCalledWith("exp-heatmap:user-123", {
        expire: 0,
      });
    });

    it("does not revalidate the tag when EXP is skipped (unregistered menuType)", async () => {
      mockGrantChallengeExp.mockResolvedValueOnce(undefined);

      await saveChallengeResult(validInput);

      expect(heatmapRevalidations()).toHaveLength(0);
    });

    it("calls revalidateTag only once per save when EXP is granted", async () => {
      mockGrantChallengeExp.mockResolvedValueOnce({
        earnedExp: 10,
        totalExp: 10,
        level: 1,
        levelUp: false,
        progressPercent: 5,
      });

      await saveChallengeResult(validInput);

      expect(heatmapRevalidations()).toHaveLength(1);
    });

    it("calls revalidateTag AFTER db.transaction resolves (not inside)", async () => {
      const order: string[] = [];
      mockRevalidateTag.mockImplementation((tag: string) => {
        if (tag.startsWith("exp-heatmap:")) order.push("revalidateTag");
      });
      mockGrantChallengeExp.mockImplementationOnce(async () => {
        order.push("grantChallengeExp");
        return {
          earnedExp: 10,
          totalExp: 10,
          level: 1,
          levelUp: false,
          progressPercent: 5,
        };
      });
      // Wrap transaction to record begin/end around the callback
      mockTransaction.mockImplementationOnce(
        async (
          callback: (tx: { insert: typeof mockInsert }) => Promise<unknown>,
        ) => {
          order.push("tx-begin");
          const out = await callback({ insert: mockInsert });
          order.push("tx-commit");
          return out;
        },
      );

      await saveChallengeResult(validInput);

      const txCommitIdx = order.indexOf("tx-commit");
      const revalidateIdx = order.indexOf("revalidateTag");
      const grantIdx = order.indexOf("grantChallengeExp");
      expect(txCommitIdx).toBeGreaterThan(-1);
      expect(revalidateIdx).toBeGreaterThan(-1);
      expect(grantIdx).toBeLessThan(txCommitIdx);
      expect(revalidateIdx).toBeGreaterThan(txCommitIdx);
    });
  });

  describe("leaderboard cache invalidation", () => {
    it("expires the saved board's leaderboard cache so the next read is fresh", async () => {
      await saveChallengeResult(validInput);

      expect(leaderboardRevalidations()).toEqual([
        ["leaderboard:jantou_fu:default", { expire: 0 }],
      ]);
    });

    it("expires only the sanma board when a sanma result is saved", async () => {
      await saveChallengeResult({
        ...validInput,
        menuType: "score_calculation",
        tableFormat: "sanma",
      });

      expect(leaderboardRevalidations()).toEqual([
        ["leaderboard:score_calculation:default:sanma", { expire: 0 }],
      ]);
    });

    it("leaves other boards' caches alone", async () => {
      await saveChallengeResult({
        ...validInput,
        menuType: "total_fu",
        leaderboardKey: "all",
      });

      expect(leaderboardRevalidations()).toEqual([
        ["leaderboard:total_fu:all", { expire: 0 }],
      ]);
    });

    it("does not touch the leaderboard cache for a variant that is not ranked", async () => {
      await saveChallengeResult({
        ...validInput,
        menuType: "total_fu",
        leaderboardKey: "up_to_40",
      });

      expect(leaderboardRevalidations()).toHaveLength(0);
    });

    it("does not touch the leaderboard cache when the transaction fails", async () => {
      mockTransaction.mockRejectedValue(new Error("DB connection lost"));

      await expect(saveChallengeResult(validInput)).rejects.toThrow();
      expect(leaderboardRevalidations()).toHaveLength(0);
    });
  });

  describe("transaction error propagation", () => {
    it("propagates errors thrown inside the transaction", async () => {
      const transactionError = new Error("DB connection lost");
      mockTransaction.mockRejectedValue(transactionError);

      await expect(saveChallengeResult(validInput)).rejects.toThrow(
        "DB connection lost",
      );
    });

    it("propagates errors from the insert operation", async () => {
      const insertError = new Error("Insert failed");
      mockFirstReturning.mockRejectedValue(insertError);

      await expect(saveChallengeResult(validInput)).rejects.toThrow(
        "Insert failed",
      );
    });
  });
});
