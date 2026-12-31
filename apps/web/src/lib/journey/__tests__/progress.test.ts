import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockSelect } = vi.hoisted(() => ({ mockSelect: vi.fn() }));

vi.mock("../../db", () => ({ db: { select: mockSelect } }));
vi.mock("../../db/schema", async () => await import("@/test/schema-mock"));
vi.mock("../../db/rank-queries", () => ({ getUserRankSlugs: vi.fn() }));
vi.mock("drizzle-orm", async () => await import("@/test/drizzle-orm-mock"));

import { createQueryChain } from "@/test/drizzle-mock";

import { getAttemptedPracticesOf } from "../progress";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getAttemptedPracticesOf", () => {
  it("段級位の行程は四麻の記録だけを「練習した」に数える", async () => {
    const chain = createQueryChain([
      { menuType: "score_calculation", leaderboardKey: "default" },
    ]);
    mockSelect.mockReturnValueOnce(chain);

    const attempts = await getAttemptedPracticesOf("u1");

    expect(chain.where).toHaveBeenCalledWith({
      op: "and",
      args: [
        { op: "eq", args: ["user_id", "u1"] },
        { op: "eq", args: ["table_format", "yonma"] },
      ],
    });
    expect(attempts).toEqual([
      { slug: "score-calculation", variant: "default" },
    ]);
  });
});
