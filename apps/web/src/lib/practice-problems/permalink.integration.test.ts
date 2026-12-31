// @vitest-environment node
/**
 * 問題の公開 URL の発行と読み取りの統合テスト（PostgreSQL）
 *
 * 公開 ID は DB の生成列なので、発行と読み取りの往復は実 DB で確かめる。
 * 本日の問題の表も要るので、保存だけのテスト用 DB（`test-database.ts`）とは
 * 別に、この実行だけの専用スキーマを作る。
 */
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const testDb = await vi.hoisted(async () => {
  const { createIsolatedSchemaTestDb } =
    await import("../db/isolated-schema-test-db");
  return createIsolatedSchemaTestDb({
    prefix: "problem_permalink",
    // 流すマイグレーション（依存の順）
    migrations: [
      "20261008085348_create_account_deletions.sql",
      "20261008222040_add_apple_refresh_tokens.sql",
      "20261115230546_create_practice_problems.sql",
      "20261117104232_create_daily_problems.sql",
      "20261117223813_add_daily_problem_visibility.sql",
      "20261122001626_add_daily_answer_statistics.sql",
      "20261122002406_create_practice_problem_facets.sql",
      "20261122064739_allow_unmapped_yaku_facet_error.sql",
      "20261231031230_add_practice_problems_public_id.sql",
    ],
  });
});

vi.mock("../db", async () => ({
  ...(await import("../db/schema")),
  db: process.env.BILLING_TEST_DATABASE_URL ? testDb.db() : undefined,
}));

import { isProblemPublicId } from "@mahjong-scoring/features/practice/problem-permalink";
import { eq } from "drizzle-orm";

import { dailyProblems, practiceProblems } from "../db/schema";

import {
  findProblemByPublicId,
  getIndexableProblemsForSitemap,
  issueProblemPermalink,
} from "./permalink";
import {
  allKanAgariRequest,
  meldedAgariRequest,
  parsedRequest,
  riichiTenpaiRequest,
} from "./test-requests";

const url = process.env.BILLING_TEST_DATABASE_URL;

/** 発行して公開 ID を得る */
async function issue(body: unknown): Promise<string> {
  const result = await issueProblemPermalink(body, "web");
  if (!result.ok) throw new Error(result.error);
  return result.publicId;
}

/** 発行済みの問題を、その日の本日の問題にする */
async function publishAsDaily(
  publicId: string,
  day: string,
  withheldReason?: string,
) {
  const [row] = await testDb
    .db()
    .select({ id: practiceProblems.id })
    .from(practiceProblems)
    .where(eq(practiceProblems.publicId, publicId));
  if (!row) throw new Error("Missing fixture");
  await testDb
    .db()
    .insert(dailyProblems)
    .values({ day, problemId: row.id, withheldReason });
}

// 明示されたローカル DB の専用スキーマだけを使う。アプリの表・journal には触れない。
describe.skipIf(!url)("問題の公開 URL（PostgreSQL）", () => {
  beforeAll(testDb.setup);
  afterAll(testDb.close);
  beforeEach(() => testDb.clear(["daily_problems", "practice_problems"]));

  it("公開 ID は同一性のハッシュの先頭 16 桁で、同じ盤面を何度発行しても変わらない", async () => {
    const first = await issue(meldedAgariRequest());
    const second = await issue(meldedAgariRequest());

    expect(second).toBe(first);
    const rows = await testDb.db().select().from(practiceProblems);
    expect(rows).toHaveLength(1);
    expect(isProblemPublicId(first)).toBe(true);
    expect(rows[0]).toMatchObject({
      publicId: rows[0].contentHash.slice(0, 16),
      source: "web",
    });
    expect(rows[0].publicId).toBe(first);
  });

  it("鳴き元だけ違う盤面は同じ URL になり、開くと先に保存された鳴き元が出る", async () => {
    const first = await issue(meldedAgariRequest({ ponFrom: "shimocha" }));
    const second = await issue(meldedAgariRequest({ ponFrom: "toimen" }));

    expect(second).toBe(first);
    expect((await findProblemByPublicId(second))?.request).toEqual(
      parsedRequest(meldedAgariRequest({ ponFrom: "shimocha" })),
    );
  });

  it.each([
    ["和了形", meldedAgariRequest()],
    ["聴牌形", riichiTenpaiRequest()],
  ])("%sは、発行した ID から同じ盤面が戻る", async (_name, body) => {
    const publicId = await issue(body);

    expect(await findProblemByPublicId(publicId)).toEqual({
      request: parsedRequest(body),
      dailyDay: undefined,
    });
  });

  it("発行していない ID は undefined", async () => {
    await issue(meldedAgariRequest());

    expect(await findProblemByPublicId("0".repeat(16))).toBeUndefined();
  });

  it("本日の問題として出した日が入り、非公開の日は盤面だけを返す", async () => {
    const shown = await issue(meldedAgariRequest());
    const withheld = await issue(allKanAgariRequest());
    await publishAsDaily(shown, "2026-12-01");
    await publishAsDaily(withheld, "2026-12-02", "誤りがあった");

    expect(await findProblemByPublicId(shown)).toMatchObject({
      dailyDay: "2026-12-01",
    });
    expect(await findProblemByPublicId(withheld)).toEqual({
      request: parsedRequest(allKanAgariRequest()),
      dailyDay: undefined,
    });
  });

  it("sitemap には本日の問題として出した問題だけを日付の昇順で載せ、非公開の日を含めない", async () => {
    const later = await issue(meldedAgariRequest());
    const earlier = await issue(meldedAgariRequest({ ninePinKan: "kakan" }));
    const withheld = await issue(allKanAgariRequest());
    await issue(riichiTenpaiRequest());
    await publishAsDaily(later, "2026-12-03");
    await publishAsDaily(earlier, "2026-12-01");
    await publishAsDaily(withheld, "2026-12-02", "誤りがあった");

    expect(await getIndexableProblemsForSitemap()).toEqual([
      { publicId: earlier, day: "2026-12-01" },
      { publicId: later, day: "2026-12-03" },
    ]);
  });
});
