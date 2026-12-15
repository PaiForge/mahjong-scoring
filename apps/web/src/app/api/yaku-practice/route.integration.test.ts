// @vitest-environment node
import { beforeAll, afterAll, it, describe, expect, vi } from "vitest";
import {
  archiveIdentityInput,
  parsePracticeProblemArchiveRequest,
} from "@mahjong-scoring/core";
import {
  agariInput,
  suuankouTankiAgariPayload,
} from "@mahjong-scoring/features/problem-facets/test-fixtures";
import { archivePracticeProblem } from "@/lib/practice-problems/archive";
import {
  setupPracticeProblemsTestDb,
  closePracticeProblemsTestDb,
} from "@/lib/practice-problems/test-database";
import { POST } from "./route";

vi.mock("@/lib/db", async () => {
  const { practiceProblemsTestDb } =
    await import("@/lib/practice-problems/test-database");
  return {
    ...(await import("@/lib/db/schema")),
    db: process.env.BILLING_TEST_DATABASE_URL
      ? practiceProblemsTestDb()
      : undefined,
  };
});
vi.mock("@/lib/rate-limit-ip", () => ({
  enforceIpRateLimit: async () => undefined,
}));
function request(ids: string[], excluded: string[] = []) {
  return POST(
    new Request("http://localhost/api/yaku-practice", {
      method: "POST",
      body: JSON.stringify({ ids, excluded }),
    }),
  );
}
it("未知の役IDは拒否する", async () => {
  expect((await request(["unknown"])).status).toBe(400);
});
describe.skipIf(!process.env.BILLING_TEST_DATABASE_URL)(
  "役別出題（PostgreSQL）",
  () => {
    beforeAll(setupPracticeProblemsTestDb);
    afterAll(closePracticeProblemsTestDb);
    it("保存した和了形の役を検索し、元問を除き、管理用の列を返さない", async () => {
      const row = agariInput(suuankouTankiAgariPayload());
      expect((await archivePracticeProblem(row, "ios")).ok).toBe(true);
      expect(await (await request(["Suuankou"])).json()).toEqual([row]);
      expect(await (await request(["Pinfu"])).json()).toEqual([]);
      const parsed = parsePracticeProblemArchiveRequest(row);
      if (parsed.isErr()) throw Error(parsed.error);
      expect(
        await (
          await request(["Suuankou"], [archiveIdentityInput(parsed.value)])
        ).json(),
      ).toEqual([]);
    });
  },
);
