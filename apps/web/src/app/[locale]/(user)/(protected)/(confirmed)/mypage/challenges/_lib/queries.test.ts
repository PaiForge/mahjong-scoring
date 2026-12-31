import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockSelect, mockSelectDistinct } = vi.hoisted(() => ({
  mockSelect: vi.fn(),
  mockSelectDistinct: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: { select: mockSelect, selectDistinct: mockSelectDistinct },
}));
vi.mock("@/lib/db/schema", async () => await import("@/test/schema-mock"));
vi.mock("drizzle-orm", async () => {
  const operators = await import("@/test/drizzle-orm-mock");
  return {
    ...operators,
    notInArray: (...args: unknown[]) => ({ op: "notInArray", args }),
    count: () => "count(*)",
  };
});

import { createQueryChain } from "@/test/drizzle-mock";

import {
  fetchAvailableBoards,
  fetchChallengeAttempts,
  getChallengeResultsPaginated,
} from "./queries";

const ROW = {
  id: "r1",
  menuType: "jantou_fu",
  leaderboardKey: "default",
  score: 12,
  incorrectAnswers: 1,
  createdAt: new Date("2026-10-09T15:00:00.000Z"),
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getChallengeResultsPaginated", () => {
  it("範囲内のページは件数と行を一度ずつ引く", async () => {
    const rowsChain = createQueryChain([ROW]);
    mockSelect
      .mockReturnValueOnce(createQueryChain([{ count: 21 }]))
      .mockReturnValueOnce(rowsChain);

    const result = await getChallengeResultsPaginated("u1", 2);

    expect(mockSelect).toHaveBeenCalledTimes(2);
    expect(rowsChain.limit).toHaveBeenCalledWith(20);
    expect(rowsChain.offset).toHaveBeenCalledWith(20);
    expect(result).toEqual({
      items: [
        {
          id: "r1",
          menuType: "jantou_fu",
          variant: "default",
          score: 12,
          incorrectAnswers: 1,
          createdAt: ROW.createdAt,
        },
      ],
      totalPages: 2,
      currentPage: 2,
    });
  });

  it("件数を超えるページは最後のページに丸め、その行を引き直す（空の OFFSET を返さない）", async () => {
    const outOfRange = createQueryChain([]);
    const lastPage = createQueryChain([ROW]);
    mockSelect
      .mockReturnValueOnce(createQueryChain([{ count: 3 }]))
      .mockReturnValueOnce(outOfRange)
      .mockReturnValueOnce(lastPage);

    const result = await getChallengeResultsPaginated("u1", 9);

    expect(outOfRange.offset).toHaveBeenCalledWith(160);
    expect(lastPage.offset).toHaveBeenCalledWith(0);
    expect(result.items).toHaveLength(1);
    expect(result.totalPages).toBe(1);
    expect(result.currentPage).toBe(1);
  });

  it("記録が無ければ 1 ページ目の空の一覧", async () => {
    mockSelect
      .mockReturnValueOnce(createQueryChain([{ count: 0 }]))
      .mockReturnValueOnce(createQueryChain([]))
      .mockReturnValueOnce(createQueryChain([]));

    const result = await getChallengeResultsPaginated("u1", 9);

    expect(result).toEqual({ items: [], totalPages: 1, currentPage: 1 });
  });
});

// マイレコードは形式を表す項目を持たないので、三麻の記録が混ざると四麻の
// 推移・平均・全履歴に見分けのつかない行が入る
describe("対局の形式", () => {
  const YONMA_ONLY = expect.objectContaining({
    args: expect.arrayContaining([
      { op: "eq", args: ["table_format", "yonma"] },
    ]),
  });
  const BOARD = { menuType: "score_calculation", variant: "default" } as const;
  const DAY = new Date("2026-12-01T00:00:00.000Z");

  it("全履歴は件数も行も四麻だけ", async () => {
    const chains = [
      createQueryChain([{ count: 1 }]),
      createQueryChain([ROW]),
    ] as const;
    mockSelect.mockReturnValueOnce(chains[0]).mockReturnValueOnce(chains[1]);

    await getChallengeResultsPaginated("u1", 1);

    for (const chain of chains) {
      expect(chain.where).toHaveBeenCalledWith(YONMA_ONLY);
    }
  });

  it("期間の成績は今回も前回も四麻だけ", async () => {
    const chains = [createQueryChain([ROW]), createQueryChain([])] as const;
    mockSelect.mockReturnValueOnce(chains[0]).mockReturnValueOnce(chains[1]);

    await fetchChallengeAttempts("u1", BOARD, DAY, DAY, DAY, DAY);

    for (const chain of chains) {
      expect(chain.where).toHaveBeenCalledWith(YONMA_ONLY);
    }
  });

  it("記録のある土俵の一覧は四麻の記録からだけ作る", async () => {
    const chain = createQueryChain([]);
    mockSelectDistinct.mockReturnValueOnce(chain);

    await fetchAvailableBoards("u1");

    expect(chain.where).toHaveBeenCalledWith(YONMA_ONLY);
  });
});
