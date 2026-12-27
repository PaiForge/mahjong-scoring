// @vitest-environment node
import { beforeAll, afterAll, it, describe, expect, vi } from "vitest";
import {
  archiveIdentityInput,
  parsePracticeProblemArchiveRequest,
} from "@mahjong-scoring/core";
import {
  agariInput,
  kiriageOnlyWithRenfonpaiAgariPayload,
  suuankouTankiAgariPayload,
} from "@mahjong-scoring/features/problem-facets/test-fixtures";
import { archivePracticeProblem } from "@/lib/practice-problems/archive";
import {
  setupPracticeProblemsTestDb,
  closePracticeProblemsTestDb,
} from "@/lib/practice-problems/test-database";
import { POST } from "./route";
import { postJsonRequest } from "@/test/request";

vi.mock(
  "@/lib/db",
  async () => await import("@/lib/practice-problems/test-database-mock"),
);
vi.mock("@/lib/rate-limit-ip", () => ({
  enforceIpRateLimit: async () => undefined,
}));
function query(condition: Record<string, unknown>, excluded: string[] = []) {
  return POST(
    postJsonRequest("http://localhost/api/yaku-practice", {
      ...condition,
      excluded,
    }),
  );
}
function request(ids: string[], excluded: string[] = []) {
  return query({ ids }, excluded);
}
it("未知の役IDは拒否する", async () => {
  expect((await request(["unknown"])).status).toBe(400);
});
it("条件の無い要求、扱わない符・待ちの形、条件を持たない章は拒否する", async () => {
  expect((await query({})).status).toBe(400);
  expect((await query({ fu: 32 })).status).toBe(400);
  for (const machi of ["Ryanmen", "Shanpon"])
    expect((await query({ machi })).status).toBe(400);
  expect((await query({ machi: "Nobetan" })).status).toBe(400);
  expect((await query({ lesson: "jantou-fu" })).status).toBe(400);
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
    it("合計符と待ちの形で検索し、満貫以上の手を符の検索に出さない", async () => {
      // 3 翻 50 符の嵌張ロン。先のテストが保存した四暗刻単騎は役満
      const row = agariInput(kiriageOnlyWithRenfonpaiAgariPayload());
      expect((await archivePracticeProblem(row, "ios")).ok).toBe(true);
      const rows = async (condition: Record<string, unknown>) =>
        await (await query(condition)).json();
      expect(await rows({ fu: 50 })).toEqual([row]);
      expect(await rows({ machi: "Kanchan" })).toEqual([row]);
      expect(await rows({ fu: 50, machi: "Kanchan" })).toEqual([row]);
      expect(await rows({ lesson: "machi-fu", machi: "Penchan" })).toEqual([]);
      expect(await rows({ fu: 40 })).toEqual([]);
      // 門前の嵌張ロン。章の条件は満貫未満に限るので、役満の単騎は待ちの符の章に出ない
      expect(await rows({ lesson: "machi-fu" })).toEqual([row]);
      expect(await rows({ lesson: "menzen-mentsu-score" })).toEqual([row]);
      expect(await rows({ lesson: "furo-score" })).toEqual([]);
      expect(await rows({ lesson: "pinfu-score" })).toEqual([]);
      const yakuman = await rows({ ids: ["Suuankou"] });
      expect(yakuman).toHaveLength(1);
      for (const fu of [20, 25, 30, 40, 60, 70, 80, 90, 100, 110])
        expect(await rows({ fu })).toEqual([]);
    });
  },
);
