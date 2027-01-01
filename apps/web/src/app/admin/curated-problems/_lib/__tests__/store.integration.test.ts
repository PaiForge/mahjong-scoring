// @vitest-environment node
/**
 * 作成した問題の読み書きの統合テスト（PostgreSQL）
 *
 * 盤面の保存（保存問題の同一性の一意制約）・一覧への追加（問題の一意制約）・監査ログを
 * 1 つの流れで確かめるので、実 DB の専用スキーマで走らせる。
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
    await import("@/lib/db/isolated-schema-test-db");
  const { CURATED_PROBLEMS_MIGRATIONS, PRACTICE_PROBLEMS_MIGRATIONS } =
    await import("@/lib/db/test-migrations");
  return createIsolatedSchemaTestDb({
    prefix: "curated_problems",
    // 流すマイグレーション（依存の順）
    migrations: [
      ...PRACTICE_PROBLEMS_MIGRATIONS,
      // 盤面の保存が属性の行も書く（`lib/practice-problems/facets.ts`）
      "20261122002406_create_practice_problem_facets.sql",
      "20261122064739_allow_unmapped_yaku_facet_error.sql",
      ...CURATED_PROBLEMS_MIGRATIONS,
      "20260407085342_create_moderation_actions_and_user_activity_log.sql",
      "20261027120200_add_target_key_to_moderation_actions.sql",
    ],
  });
});

vi.mock("@/lib/db", async () => ({
  ...(await import("@/lib/db/schema")),
  db: process.env.BILLING_TEST_DATABASE_URL ? testDb.db() : undefined,
}));

import {
  HaiKind,
  parseProblemDraft,
  type ProblemDraft,
} from "@mahjong-scoring/core";
import { eq } from "drizzle-orm";

import {
  curatedProblems,
  moderationActions,
  practiceProblems,
} from "@/lib/db/schema";
import { archivePracticeProblem } from "@/lib/practice-problems/archive";

import {
  createCuratedProblem,
  deleteCuratedProblem,
  fetchCuratedProblems,
  updateCuratedProblemNote,
} from "../store";

const url = process.env.BILLING_TEST_DATABASE_URL;

const ADMIN = {
  actorId: "99999999-9999-4999-8999-999999999999",
  ipAddress: "203.0.113.7",
};

/** 門前の清一色の和了形（`1234566667789m` ツモ 5m）。欄を差し替えて別の盤面にできる */
function requestOf(overrides: Partial<ProblemDraft> = {}) {
  const parsed = parseProblemDraft({
    kind: "agari-score",
    tableFormat: "yonma",
    hand: "1234566667789m",
    agariHai: "5m",
    isTsumo: true,
    jikaze: HaiKind.Nan,
    bakaze: HaiKind.Ton,
    doraMarkers: "4z",
    isRiichi: false,
    uraDoraMarkers: "",
    nukiPeiCount: 0,
    ...overrides,
  });
  if (parsed.isErr()) throw new Error(parsed.error);
  return parsed.value;
}

/** 監査ログの行（古い順） */
async function auditLog() {
  return testDb
    .db()
    .select()
    .from(moderationActions)
    .orderBy(moderationActions.createdAt);
}

// 明示されたローカル DB の専用スキーマだけを使う。アプリの表・journal には触れない。
describe.skipIf(!url)("作成した問題（PostgreSQL）", () => {
  beforeAll(testDb.setup);
  afterAll(testDb.close);
  beforeEach(() =>
    testDb.clear([
      "moderation_actions",
      "curated_problems",
      "practice_problem_facets",
      "practice_problem_facet_sets",
      "practice_problems",
    ]),
  );

  it("盤面を由来 admin で保存し、一覧に足して監査ログに残す", async () => {
    const result = await createCuratedProblem(requestOf(), "出典のメモ", ADMIN);

    expect(result.created).toBe(true);
    const [problem] = await testDb.db().select().from(practiceProblems);
    expect(problem).toMatchObject({ kind: "agari-score", source: "admin" });
    const [curated] = await testDb.db().select().from(curatedProblems);
    expect(curated).toMatchObject({
      id: result.id,
      problemId: problem.id,
      note: "出典のメモ",
    });
    expect(await auditLog()).toMatchObject([
      {
        actorId: ADMIN.actorId,
        action: "create_curated_problem",
        targetType: "curated_problem",
        targetKey: result.id,
        ipAddress: ADMIN.ipAddress,
        metadata: { after: { problemId: problem.id, note: "出典のメモ" } },
      },
    ]);
  });

  it("同じ盤面をもう一度作っても行は増えず、先のメモを上書きしない", async () => {
    const first = await createCuratedProblem(requestOf(), "先のメモ", ADMIN);
    // 手牌の並びだけ違う、同じ盤面
    const second = await createCuratedProblem(
      requestOf({ hand: "9877666654321m" }),
      "後のメモ",
      ADMIN,
    );

    expect(second).toEqual({ id: first.id, created: false });
    expect(await testDb.db().select().from(practiceProblems)).toHaveLength(1);
    const rows = await testDb.db().select().from(curatedProblems);
    expect(rows).toHaveLength(1);
    expect(rows[0].note).toBe("先のメモ");
    expect(await auditLog()).toHaveLength(1);
  });

  it("練習から先に保存された盤面は、その行を指し、由来を書き換えない", async () => {
    await archivePracticeProblem(requestOf(), "ios");

    const result = await createCuratedProblem(requestOf(), "", ADMIN);

    expect(result.created).toBe(true);
    const problems = await testDb.db().select().from(practiceProblems);
    expect(problems).toHaveLength(1);
    expect(problems[0].source).toBe("ios");
    const [curated] = await testDb.db().select().from(curatedProblems);
    expect(curated.problemId).toBe(problems[0].id);
  });

  it("メモを書き換え、前後のメモを監査ログに残す", async () => {
    const { id } = await createCuratedProblem(requestOf(), "前", ADMIN);

    expect(await updateCuratedProblemNote(id, "後", ADMIN)).toBe(true);

    const [curated] = await testDb.db().select().from(curatedProblems);
    expect(curated.note).toBe("後");
    expect(curated.updatedAt.getTime()).toBeGreaterThanOrEqual(
      curated.createdAt.getTime(),
    );
    expect((await auditLog()).at(-1)).toMatchObject({
      action: "update_curated_problem_note",
      targetKey: id,
      metadata: { problemId: curated.problemId, before: "前", after: "後" },
    });
  });

  it("一覧から外しても盤面の行は残り、消した行を監査ログに残す", async () => {
    const { id } = await createCuratedProblem(requestOf(), "消えるメモ", ADMIN);

    expect(await deleteCuratedProblem(id, ADMIN)).toBe(true);

    expect(await testDb.db().select().from(curatedProblems)).toHaveLength(0);
    expect(await testDb.db().select().from(practiceProblems)).toHaveLength(1);
    expect((await auditLog()).at(-1)).toMatchObject({
      action: "delete_curated_problem",
      targetKey: id,
      metadata: { before: { id, note: "消えるメモ" } },
    });
  });

  it("無い行のメモの更新と削除は false を返し、監査ログに残さない", async () => {
    const missing = "00000000-0000-4000-8000-000000000000";

    expect(await updateCuratedProblemNote(missing, "メモ", ADMIN)).toBe(false);
    expect(await deleteCuratedProblem(missing, ADMIN)).toBe(false);
    expect(await auditLog()).toHaveLength(0);
  });

  it("一覧は足した新しい順に、盤面の行と一緒に返す", async () => {
    const older = await createCuratedProblem(requestOf(), "古い", ADMIN);
    const newer = await createCuratedProblem(
      requestOf({ isTsumo: false }),
      "新しい",
      ADMIN,
    );
    // 同じトランザクション時刻にならないよう、足した時刻を明示する
    await testDb
      .db()
      .update(curatedProblems)
      .set({ createdAt: new Date("2027-01-01T00:00:00Z") })
      .where(eq(curatedProblems.id, older.id));

    const page = await fetchCuratedProblems(1);

    expect(page).toMatchObject({ total: 2, page: 1, totalPages: 1 });
    expect(page.entries.map((entry) => entry.curated.id)).toEqual([
      newer.id,
      older.id,
    ]);
    expect(page.entries[0].problem.payload).toMatchObject({ isTsumo: false });
  });

  it("問題が無ければ空の 1 ページを返す", async () => {
    expect(await fetchCuratedProblems(3)).toEqual({
      entries: [],
      total: 0,
      page: 1,
      totalPages: 1,
    });
  });
});
