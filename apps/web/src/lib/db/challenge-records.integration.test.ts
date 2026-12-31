// @vitest-environment node
/**
 * 四麻と三麻の記録が混ざらないことの統合テスト（PostgreSQL）
 *
 * 自己ベストは主キーと UPSERT の衝突対象の組で決まり、月間ランキングと自分の
 * 順位は `DISTINCT ON` / `ROW_NUMBER` を含む SQL なので、実 DB で確かめる。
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
    await import("./isolated-schema-test-db");
  return createIsolatedSchemaTestDb({
    prefix: "challenge_records",
    // 流すマイグレーション（依存の順）
    migrations: [
      "20260401054551_create_profiles_table.sql",
      "20260402095956_create_challenge_results_and_best_scores.sql",
      "20260410043012_create_exp_events_and_user_exp.sql",
      "20260625030803_add_bio_and_social_to_profiles.sql",
      "20260823102421_add_hidden_from_leaderboard_to_profiles.sql",
      "20261130125601_add_deleted_at_to_challenge_results.sql",
      "20261231084856_add_table_format_to_challenge_records.sql",
      "20261231085105_add_table_format_to_best_score_key.sql",
    ],
  });
});

vi.mock("./index", async () => ({
  ...(await import("./schema")),
  db: process.env.BILLING_TEST_DATABASE_URL ? testDb.db() : undefined,
}));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  unstable_cache: <T>(fn: T): T => fn,
}));

import type { TableFormat } from "@mahjong-scoring/core";

import {
  fetchAvailableBoards,
  getChallengeResultsPaginated,
} from "@/app/[locale]/(user)/(protected)/(confirmed)/mypage/challenges/_lib/queries";

import { getAttemptedPracticesOf } from "../journey/progress";
import { getLeaderboard } from "../leaderboard/get-leaderboard";
import { getUserRanks } from "../leaderboard/user-ranks";

import { removeChallengeResult } from "./remove-challenge-result";
import { saveChallengeResult } from "./save-challenge-result";
import { challengeBestScores, profiles } from "./schema";
import { getScoreComparison } from "./score-comparison-queries";

const ALICE = "11111111-1111-4111-8111-111111111111";
const BOB = "22222222-2222-4222-8222-222222222222";
const MENU = "score_calculation" as const;

function save(userId: string, tableFormat: TableFormat, score: number) {
  return saveChallengeResult({
    userId,
    menuType: MENU,
    leaderboardKey: "default",
    tableFormat,
    score,
    incorrectAnswers: 0,
    timeTaken: 60,
  });
}

/** 自己ベストの行を「形式 → 正答数」で読む */
async function bestScoresByFormat() {
  const rows = await testDb.db().select().from(challengeBestScores);
  return rows
    .map(
      (row) =>
        `${row.userId === ALICE ? "alice" : "bob"}:${row.tableFormat}=${row.score}`,
    )
    .sort();
}

/** ランキングを「ユーザー名=正答数」の並びで読む */
async function ranking(
  tableFormat: TableFormat,
  period: "all-time" | "monthly",
) {
  const page = await getLeaderboard(
    { menuType: MENU, variant: "default", tableFormat },
    period,
    1,
  );
  return page?.rows.map((row) => `${row.rank}:${row.username}=${row.score}`);
}

describe.skipIf(!process.env.BILLING_TEST_DATABASE_URL)(
  "四麻と三麻の記録（PostgreSQL）",
  () => {
    beforeAll(async () => {
      await testDb.setup();
      await testDb
        .db()
        .insert(profiles)
        .values([
          { id: ALICE, username: "alice" },
          { id: BOB, username: "bob" },
        ]);
    });
    beforeEach(async () => {
      await testDb.clear([
        "challenge_best_scores",
        "challenge_results",
        "exp_events",
        "user_exp",
      ]);
    });
    afterAll(async () => {
      await testDb.close();
    });

    it("自己ベストは形式ごとに 1 行で、互いを書き換えない", async () => {
      await save(ALICE, "yonma", 10);
      await save(ALICE, "sanma", 30);
      await save(ALICE, "yonma", 12);
      await save(ALICE, "sanma", 5);

      expect(await bestScoresByFormat()).toEqual([
        "alice:sanma=30",
        "alice:yonma=12",
      ]);
    });

    it("全期間・月間のランキングは形式ごとに並ぶ", async () => {
      await save(ALICE, "yonma", 10);
      await save(BOB, "yonma", 12);
      await save(ALICE, "sanma", 30);

      for (const period of ["all-time", "monthly"] as const) {
        expect(await ranking("yonma", period)).toEqual([
          "1:bob=12",
          "2:alice=10",
        ]);
        expect(await ranking("sanma", period)).toEqual(["1:alice=30"]);
      }
    });

    it("自分の順位の一覧は四麻の順位で、三麻だけの練習は出ない", async () => {
      await save(ALICE, "yonma", 10);
      await save(BOB, "yonma", 12);
      // 三麻なら 1 位だが、一覧は四麻の土俵
      await save(ALICE, "sanma", 30);
      await save(BOB, "sanma", 1);

      for (const period of ["all-time", "monthly"] as const) {
        expect(await getUserRanks(ALICE, period)).toEqual([
          { menuType: MENU, variant: "default", rank: 2 },
        ]);
      }
    });

    it("過去の記録との比較は同じ形式の中だけで行う", async () => {
      await save(ALICE, "yonma", 25);
      const first = await save(ALICE, "sanma", 8);

      const compare = (tableFormat: TableFormat, id: string) =>
        getScoreComparison(ALICE, MENU, "default", tableFormat, id);

      expect(await compare("sanma", first.challengeResultId)).toEqual({
        current: { score: 8, incorrectAnswers: 0, timeTaken: 60 },
        previousBest: undefined,
        previousLast: undefined,
      });
      // 三麻の成績の ID を四麻の結果ページに付けても、四麻の「今回」にはならない
      expect(
        (await compare("yonma", first.challengeResultId)).current,
      ).toBeUndefined();
    });

    it("マイレコードと行程の「練習した」に三麻の記録が出ない", async () => {
      await save(ALICE, "sanma", 30);

      expect(await fetchAvailableBoards(ALICE)).toEqual([]);
      expect((await getChallengeResultsPaginated(ALICE)).items).toEqual([]);
      expect(await getAttemptedPracticesOf(ALICE)).toEqual([]);

      await save(ALICE, "yonma", 10);

      expect(await fetchAvailableBoards(ALICE)).toEqual([
        { menuType: MENU, variant: "default" },
      ]);
      expect(
        (await getChallengeResultsPaginated(ALICE)).items.map((r) => r.score),
      ).toEqual([10]);
      expect(await getAttemptedPracticesOf(ALICE)).toHaveLength(1);
    });

    it("記録を取り除くと、その形式の自己ベストだけを組み直す", async () => {
      await save(ALICE, "yonma", 10);
      await save(ALICE, "sanma", 8);
      const cheated = await save(ALICE, "sanma", 30);

      const removed = await testDb
        .db()
        .transaction((tx) =>
          removeChallengeResult(tx, cheated.challengeResultId, new Date()),
        );

      expect(removed).toMatchObject({
        tableFormat: "sanma",
        bestBefore: { score: 30 },
        bestAfter: { score: 8 },
      });
      expect(await bestScoresByFormat()).toEqual([
        "alice:sanma=8",
        "alice:yonma=10",
      ]);
    });
  },
);
