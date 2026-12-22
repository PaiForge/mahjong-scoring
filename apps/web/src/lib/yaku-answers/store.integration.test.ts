// @vitest-environment node
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { YAKU_ANSWER_RECORD_LIMIT } from "@mahjong-scoring/features/yaku-weakness/record";
import { eq } from "drizzle-orm";

import { accountDeletions, yakuAnswerRecords } from "../db/schema";

import {
  clearYakuAnswers,
  getYakuAnswerSummary,
  recordYakuAnswer,
} from "./store";
import {
  clearYakuAnswersTestDb,
  closeYakuAnswersTestDb,
  setupYakuAnswersTestDb,
  yakuAnswersTestDb,
} from "./test-database";

vi.mock("../db", async () => await import("./test-database-mock"));
vi.mock("../log-error", async () => await import("@/test/log-error-mock"));

const ALICE = "11111111-1111-4111-8111-111111111111";
const BOB = "22222222-2222-4222-8222-222222222222";
const miss = { correct: [], missed: ["Tanyao"], wrong: [] };
const hit = { correct: ["Tanyao"], missed: [], wrong: ["Pinfu"] };

it("記録の形でない本文は保存しない", async () => {
  expect(await recordYakuAnswer(ALICE, { correct: ["Nope"] }, "web")).toEqual({
    ok: false,
    error: "invalid",
  });
});

describe.skipIf(!process.env.BILLING_TEST_DATABASE_URL)(
  "役の解答の記録（PostgreSQL）",
  () => {
    beforeAll(setupYakuAnswersTestDb);
    afterAll(closeYakuAnswersTestDb);
    beforeEach(clearYakuAnswersTestDb);

    it("記録を役ごとに数え、他の利用者の記録を混ぜない", async () => {
      expect(await recordYakuAnswer(ALICE, miss, "web")).toEqual({ ok: true });
      expect(await recordYakuAnswer(ALICE, hit, "ios")).toEqual({ ok: true });
      expect(await recordYakuAnswer(BOB, miss, "web")).toEqual({ ok: true });
      const summary = await getYakuAnswerSummary(ALICE);
      expect(summary.answers).toBe(2);
      expect(
        [...summary.yaku].sort((a, b) => a.id.localeCompare(b.id)),
      ).toEqual([
        { id: "Pinfu", expected: 0, missed: 0, wrong: 1 },
        { id: "Tanyao", expected: 2, missed: 1, wrong: 0 },
      ]);
    });

    it("利用者ごとに新しい上限件数だけ残し、古い行から消す", async () => {
      const db = yakuAnswersTestDb();
      const at = (seconds: number) =>
        new Date(Date.UTC(2026, 0, 1, 0, 0, seconds));
      await db.insert(yakuAnswerRecords).values(
        Array.from({ length: YAKU_ANSWER_RECORD_LIMIT }, (_, i) => ({
          userId: ALICE,
          correct: [],
          missed: ["Pinfu"],
          wrong: [],
          source: "web",
          answeredAt: at(i),
        })),
      );
      await db.insert(yakuAnswerRecords).values({
        userId: BOB,
        correct: ["Pinfu"],
        missed: [],
        wrong: [],
        source: "web",
        answeredAt: at(0),
      });
      expect(await recordYakuAnswer(ALICE, hit, "web")).toEqual({ ok: true });
      const rows = await db
        .select({ answeredAt: yakuAnswerRecords.answeredAt })
        .from(yakuAnswerRecords)
        .where(eq(yakuAnswerRecords.userId, ALICE));
      expect(rows).toHaveLength(YAKU_ANSWER_RECORD_LIMIT);
      // 最も古い 1 行（0 秒）が消え、足した 1 行が残る
      expect(
        rows.some((row) => row.answeredAt.getTime() === at(0).getTime()),
      ).toBe(false);
      const summary = await getYakuAnswerSummary(ALICE);
      expect(summary.yaku.find(({ id }) => id === "Tanyao")?.expected).toBe(1);
      // 他の利用者の行は、古くても消さない
      expect((await getYakuAnswerSummary(BOB)).answers).toBe(1);
    });

    it("並行保存でも保存行は上限を超えない", async () => {
      const db = yakuAnswersTestDb();
      await db
        .insert(yakuAnswerRecords)
        .values(
          Array.from({ length: YAKU_ANSWER_RECORD_LIMIT }, () => ({
            ...miss,
            userId: ALICE,
            source: "web",
          })),
        );
      const results = await Promise.all(
        Array.from({ length: 8 }, () => recordYakuAnswer(ALICE, hit, "ios")),
      );
      expect(results.every((r) => r.ok)).toBe(true);
      expect(await db.select().from(yakuAnswerRecords)).toHaveLength(
        YAKU_ANSWER_RECORD_LIMIT,
      );
      expect(
        (await getYakuAnswerSummary(ALICE)).yaku.find((t) => t.id === "Pinfu")
          ?.wrong,
      ).toBe(8);
    });

    it("退会受付済みなら遅れて届いた解答を保存しない", async () => {
      await yakuAnswersTestDb()
        .insert(accountDeletions)
        .values({ userId: ALICE });
      expect(await recordYakuAnswer(ALICE, hit, "web")).toEqual({ ok: true });
      expect((await getYakuAnswerSummary(ALICE)).answers).toBe(0);
    });

    it("全消去は本人の記録だけを消し、何度呼んでもよい", async () => {
      await recordYakuAnswer(ALICE, miss, "web");
      await recordYakuAnswer(BOB, miss, "web");
      await clearYakuAnswers(ALICE);
      await clearYakuAnswers(ALICE);
      expect(await getYakuAnswerSummary(ALICE)).toEqual({
        answers: 0,
        yaku: [],
      });
      expect((await getYakuAnswerSummary(BOB)).answers).toBe(1);
    });

    it("DB の制約は、役 ID の形でない値と空の記録を拒む", async () => {
      const db = yakuAnswersTestDb();
      const row = {
        userId: ALICE,
        correct: [],
        missed: [],
        wrong: [],
        source: "web",
      };
      await expect(db.insert(yakuAnswerRecords).values(row)).rejects.toThrow();
      await expect(
        db.insert(yakuAnswerRecords).values({ ...row, wrong: ["a,b; drop"] }),
      ).rejects.toThrow();
      await expect(
        db
          .insert(yakuAnswerRecords)
          .values({ ...row, wrong: ["Pinfu"], source: "x" }),
      ).rejects.toThrow();
    });
  },
);
