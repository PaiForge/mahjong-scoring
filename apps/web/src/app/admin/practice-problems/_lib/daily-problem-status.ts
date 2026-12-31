import "server-only";
import type { TableFormat } from "@mahjong-scoring/core";
import { and, count, desc, eq } from "drizzle-orm";
import { jstDayKey } from "@mahjong-scoring/features/jst";
import {
  dailyProblemCandidateConditions,
  dailyProblemPayloadOf,
} from "@/lib/daily-problem/today";
import { dailyProblems, db, practiceProblems } from "@/lib/db";

/**
 * その形式の本日の問題の候補在庫と直近の公開状態を読む。選出・固定はしない。
 * 本日の問題運用状況
 *
 * 全候補の再採点はせず、最大300件の標本で適格数を数える。標本が全件なら
 * 在庫の正確な数、一部なら下限。公開ページの要求ではこの検査を実行しない。
 */
export async function readDailyProblemStatus(
  now: Date,
  tableFormat: TableFormat,
) {
  const candidate = and(
    ...dailyProblemCandidateConditions(jstDayKey(now), tableFormat),
  );
  const [totals, sample, recent] = await Promise.all([
    db.select({ total: count() }).from(practiceProblems).where(candidate),
    db
      .select({
        kind: practiceProblems.kind,
        schemaVersion: practiceProblems.schemaVersion,
        payload: practiceProblems.payload,
      })
      .from(practiceProblems)
      .where(candidate)
      .orderBy(practiceProblems.id)
      .limit(300),
    db
      .select()
      .from(dailyProblems)
      .where(eq(dailyProblems.tableFormat, tableFormat))
      .orderBy(desc(dailyProblems.day))
      .limit(14),
  ]);
  const eligible = sample.filter(
    (row) => dailyProblemPayloadOf(row) !== undefined,
  ).length;
  return {
    total: totals[0]?.total ?? 0,
    checked: sample.length,
    eligible,
    recent,
  };
}
