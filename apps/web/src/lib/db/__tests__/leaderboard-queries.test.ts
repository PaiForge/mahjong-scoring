import { describe, expect, it, vi, beforeEach } from "vitest";

import {
  createQueryChain,
  createSelectSequenceMock,
} from "@/test/drizzle-mock";

// ---------------------------------------------------------------------------
// Hoisted mocks
// ---------------------------------------------------------------------------

const { mockExecute } = vi.hoisted(() => ({
  mockExecute: vi.fn(),
}));

const selectSequence = createSelectSequenceMock();

vi.mock("../index", () => ({
  db: {
    get select() {
      return selectSequence.select;
    },
    get selectDistinctOn() {
      return (..._args: unknown[]) => {
        // For monthly ranking subquery, return a chain that .as() returns an object
        const chain = createQueryChain([]);
        // Override .as to return a subquery reference object
        (chain as Record<string, unknown>)["as"] = vi.fn(() => ({
          userId: "sub_user_id",
          score: "sub_score",
          incorrectAnswers: "sub_incorrect_answers",
          timeTaken: "sub_time_taken",
        }));
        return chain;
      };
    },
    execute: mockExecute,
  },
}));

vi.mock("../schema", async () => await import("@/test/schema-mock"));

vi.mock("drizzle-orm", async () => await import("@/test/drizzle-orm-mock"));

import { eq, gte } from "drizzle-orm";

import {
  getAllTimeRanking,
  getMonthlyRanking,
  startOfCurrentMonth,
} from "../leaderboard-queries";
import { visibleOnLeaderboard } from "../leaderboard-visibility";
import {
  getUserAllTimeRankedRow,
  getUserMonthlyRankedRow,
} from "../user-rank-queries";

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

/**
 * テストで固定する「今」
 *
 * 月間クエリは境界を引数で受け取るため、実行時の実時刻に左右されない。
 */
const NOW = new Date("2026-08-15T12:00:00.000Z");

/**
 * SQL が返す生のランキング行（snake_case）を組み立てる
 *
 * `mapRawRankedRow` の変換を検証するためのモック入力。既定は
 * 「表示名あり・アバターなし・1位」で、見たい差分だけ上書きする。
 */
function rawRankedRow(overrides: Record<string, unknown> = {}) {
  return {
    user_id: "user-a",
    username: "alice",
    score: 20,
    incorrect_answers: 0,
    time_taken: 30,
    display_name: "Alice",
    avatar_url: null,
    rank: 1,
    ...overrides,
  };
}

describe("startOfCurrentMonth", () => {
  it("当月1日の JST 0 時（UTC では前日 15 時）を返す", () => {
    expect(
      startOfCurrentMonth(new Date("2026-08-15T12:34:56.789Z")).toISOString(),
    ).toBe("2026-07-31T15:00:00.000Z");
  });

  it("月初の瞬間そのものを渡してもその月に留まる", () => {
    expect(
      startOfCurrentMonth(new Date("2026-07-31T15:00:00.000Z")).toISOString(),
    ).toBe("2026-07-31T15:00:00.000Z");
  });

  it("JST の月末最後のミリ秒でもまだ当月を指す", () => {
    expect(
      startOfCurrentMonth(new Date("2026-08-31T14:59:59.999Z")).toISOString(),
    ).toBe("2026-07-31T15:00:00.000Z");
  });

  it("年をまたぐ（1月は前年12月へ戻らない）", () => {
    expect(
      startOfCurrentMonth(new Date("2026-12-31T15:00:00.000Z")).toISOString(),
    ).toBe("2026-12-31T15:00:00.000Z");
  });

  // 月の境界は JST で切る。UTC ではまだ前月でも、JST の 1 日に入っていれば当月。
  it("UTC がまだ前月でも JST で翌月に入っていれば翌月を指す", () => {
    // JST 2026-09-01 08:30 = UTC 2026-08-31 23:30
    expect(
      startOfCurrentMonth(new Date("2026-08-31T23:30:00.000Z")).toISOString(),
    ).toBe("2026-08-31T15:00:00.000Z");
  });
});

describe("getAllTimeRanking", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    selectSequence.setResults();
  });

  it("returns rows with null coalesced to undefined", async () => {
    selectSequence.setResults(
      // First select: data rows
      [
        {
          userId: "user-a",
          username: "alice",
          score: 20,
          incorrectAnswers: 0,
          timeTaken: 30,
          displayName: "Alice",
          avatarUrl: null,
        },
        {
          userId: "user-b",
          username: "bob",
          score: 18,
          incorrectAnswers: 1,
          timeTaken: 40,
          displayName: null,
          avatarUrl: null,
        },
      ],
      // Second select: count
      [{ count: 2 }],
    );

    const result = await getAllTimeRanking(
      "jantou_fu",
      "default",
      "yonma",
      0,
      20,
    );

    expect(result.rows).toHaveLength(2);
    expect(result.rows[0]).toEqual({
      userId: "user-a",
      username: "alice",
      score: 20,
      incorrectAnswers: 0,
      timeTaken: 30,
      displayName: "Alice",
      avatarUrl: undefined,
    });
    expect(result.rows[1]).toEqual({
      userId: "user-b",
      username: "bob",
      score: 18,
      incorrectAnswers: 1,
      timeTaken: 40,
      displayName: undefined,
      avatarUrl: undefined,
    });
  });

  it("returns total count from the count query", async () => {
    selectSequence.setResults(
      [
        {
          userId: "user-a",
          username: "a",
          score: 1,
          incorrectAnswers: 0,
          timeTaken: 10,
          displayName: null,
          avatarUrl: null,
        },
      ],
      [{ count: 42 }],
    );

    const result = await getAllTimeRanking(
      "jantou_fu",
      "default",
      "yonma",
      0,
      20,
    );

    expect(result.total).toBe(42);
  });

  it("returns total 0 when count row is missing", async () => {
    selectSequence.setResults([], []);

    const result = await getAllTimeRanking(
      "jantou_fu",
      "default",
      "yonma",
      0,
      20,
    );

    expect(result.total).toBe(0);
    expect(result.rows).toEqual([]);
  });

  // 一覧だけ絞ると total が実際の行数より多くなり、末尾に空ページができる
  it("applies the visibility filter to both the rows query and the count query", async () => {
    selectSequence.setResults([], [{ count: 0 }]);

    await getAllTimeRanking("jantou_fu", "default", "yonma", 0, 20);

    expect(selectSequence.chains).toHaveLength(2);
    for (const chain of selectSequence.chains) {
      expect(chain.innerJoin).toHaveBeenCalled();
      expect(chain.where).toHaveBeenCalledWith(
        expect.objectContaining({
          op: "and",
          args: expect.arrayContaining([visibleOnLeaderboard()]),
        }),
      );
    }
  });
});

// 四麻と三麻は順位を別に数える。一覧・件数・自分の順位のどれか 1 つでも形式で
// 絞り忘れると、四麻の順位表に三麻の記録が混ざる
describe("対局の形式での絞り込み", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    selectSequence.setResults([], [{ count: 0 }]);
    mockExecute.mockResolvedValue([]);
  });

  const inFormat = (format: string) => ({
    op: "eq",
    args: ["table_format", format],
  });

  it.each(["yonma", "sanma"] as const)(
    "全期間の一覧と件数を %s だけに絞る",
    async (format) => {
      await getAllTimeRanking("score_calculation", "default", format, 0, 20);

      expect(selectSequence.chains).toHaveLength(2);
      for (const chain of selectSequence.chains) {
        expect(chain.where).toHaveBeenCalledWith(
          expect.objectContaining({
            args: expect.arrayContaining([inFormat(format)]),
          }),
        );
      }
    },
  );

  it.each(["yonma", "sanma"] as const)(
    "月間の母集団を %s だけに絞る（一覧も自分の順位も同じ条件を通る）",
    async (format) => {
      await getMonthlyRanking(
        "score_calculation",
        "default",
        format,
        0,
        20,
        NOW,
      );
      expect(eq).toHaveBeenCalledWith("table_format", format);

      vi.mocked(eq).mockClear();
      await getUserMonthlyRankedRow(
        "user-a",
        "score_calculation",
        "default",
        format,
        NOW,
      );
      expect(eq).toHaveBeenCalledWith("table_format", format);
    },
  );

  it("全期間の自分の順位を、渡した形式で絞る", async () => {
    await getUserAllTimeRankedRow(
      "user-a",
      "score_calculation",
      "default",
      "sanma",
    );

    expect(JSON.stringify(mockExecute.mock.calls[0])).toMatch(
      /table_format = .*"sanma"/,
    );
  });
});

describe("getMonthlyRanking", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    selectSequence.setResults();
  });

  it("returns rows with null coalesced to undefined", async () => {
    selectSequence.setResults(
      // First select (outer query with data rows)
      [
        {
          userId: "user-a",
          username: "alice",
          score: 15,
          incorrectAnswers: 1,
          timeTaken: 35,
          displayName: null,
          avatarUrl: null,
        },
      ],
      // Second select (count)
      [{ count: 1 }],
    );

    const result = await getMonthlyRanking(
      "jantou_fu",
      "default",
      "yonma",
      0,
      20,
      NOW,
    );

    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]).toMatchObject({
      userId: "user-a",
      score: 15,
      displayName: undefined,
      avatarUrl: undefined,
    });
    expect(result.total).toBe(1);
  });

  it("returns empty results when no monthly data", async () => {
    selectSequence.setResults([], []);

    const result = await getMonthlyRanking(
      "jantou_fu",
      "default",
      "yonma",
      0,
      20,
      NOW,
    );

    expect(result.rows).toEqual([]);
    expect(result.total).toBe(0);
  });

  it("applies the visibility filter to both the rows query and the count query", async () => {
    selectSequence.setResults([], [{ count: 0 }]);

    await getMonthlyRanking("jantou_fu", "default", "yonma", 0, 20, NOW);

    expect(selectSequence.chains).toHaveLength(2);
    for (const chain of selectSequence.chains) {
      expect(chain.innerJoin).toHaveBeenCalled();
      expect(chain.where).toHaveBeenCalledWith(visibleOnLeaderboard());
    }
  });

  // 実行時の実時刻を読んでいたら、この境界はテスト実行月に振れてしまう
  it("集計境界を引数の now から導く", async () => {
    selectSequence.setResults([], [{ count: 0 }]);

    await getMonthlyRanking(
      "jantou_fu",
      "default",
      "yonma",
      0,
      20,
      new Date("2026-08-31T23:30:00.000Z"),
    );

    expect(gte).toHaveBeenCalledWith(
      expect.anything(),
      // JST 2026-09-01 08:30 なので、UTC ではまだ 8 月でも 9 月の月初で切る
      new Date("2026-08-31T15:00:00.000Z"),
    );
  });
});

describe("getUserAllTimeRankedRow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns mapped row when user exists in ranking", async () => {
    mockExecute.mockResolvedValue([rawRankedRow()]);

    const result = await getUserAllTimeRankedRow(
      "user-a",
      "jantou_fu",
      "default",
      "yonma",
    );

    expect(result).toEqual({
      rank: 1,
      userId: "user-a",
      username: "alice",
      score: 20,
      incorrectAnswers: 0,
      timeTaken: 30,
      displayName: "Alice",
      avatarUrl: undefined,
    });
  });

  it("returns undefined when user is not in ranking", async () => {
    mockExecute.mockResolvedValue([]);

    const result = await getUserAllTimeRankedRow(
      "user-not-found",
      "jantou_fu",
      "default",
      "yonma",
    );

    expect(result).toBeUndefined();
  });

  it("maps null display_name and avatar_url to undefined", async () => {
    mockExecute.mockResolvedValue([
      rawRankedRow({
        user_id: "user-b",
        username: "bob",
        score: 10,
        incorrect_answers: 2,
        time_taken: 50,
        display_name: null,
        rank: 3,
      }),
    ]);

    const result = await getUserAllTimeRankedRow(
      "user-b",
      "jantou_fu",
      "default",
      "yonma",
    );

    expect(result?.displayName).toBeUndefined();
    expect(result?.avatarUrl).toBeUndefined();
  });

  it("preserves non-null display_name and avatar_url", async () => {
    mockExecute.mockResolvedValue([
      rawRankedRow({
        user_id: "user-c",
        username: "charlie",
        score: 15,
        incorrect_answers: 1,
        time_taken: 40,
        display_name: "Charlie",
        avatar_url: "https://example.com/avatar.png",
        rank: 2,
      }),
    ]);

    const result = await getUserAllTimeRankedRow(
      "user-c",
      "jantou_fu",
      "default",
      "yonma",
    );

    expect(result?.displayName).toBe("Charlie");
    expect(result?.avatarUrl).toBe("https://example.com/avatar.png");
  });
});

describe("getUserMonthlyRankedRow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns mapped row when user exists in monthly ranking", async () => {
    mockExecute.mockResolvedValue([
      rawRankedRow({
        user_id: "user-c",
        username: "charlie",
        score: 12,
        incorrect_answers: 1,
        time_taken: 45,
        display_name: "Charlie",
        avatar_url: "https://example.com/avatar.png",
        rank: 2,
      }),
    ]);

    const result = await getUserMonthlyRankedRow(
      "user-c",
      "jantou_fu",
      "default",
      "yonma",
      NOW,
    );

    expect(result).toEqual({
      rank: 2,
      userId: "user-c",
      username: "charlie",
      score: 12,
      incorrectAnswers: 1,
      timeTaken: 45,
      displayName: "Charlie",
      avatarUrl: "https://example.com/avatar.png",
    });
  });

  it("returns undefined when user has no monthly results", async () => {
    mockExecute.mockResolvedValue([]);

    const result = await getUserMonthlyRankedRow(
      "user-absent",
      "jantou_fu",
      "default",
      "yonma",
      NOW,
    );

    expect(result).toBeUndefined();
  });

  // 一覧（getMonthlyRanking）と同じ now から同じ境界が出ることが、
  // 月替わりの瞬間に両者が違う月を集計しない根拠になる
  it("集計境界を引数の now から導く", async () => {
    mockExecute.mockResolvedValue([]);

    await getUserMonthlyRankedRow(
      "user-c",
      "jantou_fu",
      "default",
      "yonma",
      new Date("2026-08-31T23:30:00.000Z"),
    );

    expect(gte).toHaveBeenCalledWith(
      expect.anything(),
      // JST 2026-09-01 08:30 なので、UTC ではまだ 8 月でも 9 月の月初で切る
      new Date("2026-08-31T15:00:00.000Z"),
    );
  });
});
