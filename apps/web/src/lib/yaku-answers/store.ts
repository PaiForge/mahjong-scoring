import "server-only";

import {
  tallyYakuAnswers,
  type YakuAnswerSummary,
} from "@mahjong-scoring/features/yaku-weakness/analysis";
import {
  parseYakuAnswerRecord,
  YAKU_ANSWER_RECORD_LIMIT,
} from "@mahjong-scoring/features/yaku-weakness/record";
import { isAnswerYakuId } from "@mahjong-scoring/core";
import { and, desc, eq, inArray } from "drizzle-orm";

import { recordActivityDay } from "../activity-days/record";
import { lockAccountForWrite } from "../users/account-write-lock";
import { lockByKey } from "../db/advisory-lock";
import { db, yakuAnswerRecords } from "../db";
import { logExternalError } from "../log-error";
import type { PracticeProblemSource } from "../practice-problems/source";

/**
 * 記録の本文の上限（バイト）
 *
 * 役 ID は最長でも 20 文字足らずで、3 つの列に各 20 個まで。JSON の括弧と引用符を
 * 足しても 2KB に収まる。
 */
export const YAKU_ANSWER_BODY_MAX_BYTES = 2048;

/**
 * 役の解答の記録の結果
 * 役の解答記録結果
 *
 * - `invalid`: 本文が記録の形でない（役 ID が選択肢に無い・重複・余計な項目）
 * - `saveFailed`: DB の失敗（記録済み）
 */
export type RecordYakuAnswerResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly error: "invalid" | "saveFailed" };

/**
 * 役を選んで答えた 1 回の解答を記録し、その利用者の古い記録を消す
 * 役の解答記録
 *
 * 方針の全文は表（`yaku_answer_records`）の TSDoc。ここは受付の順序だけを持つ:
 *
 * 1. 本文を検証する（features の `parseYakuAnswerRecord`。web とアプリの送信側と同じ形）
 * 2. 1 行足し、同じトランザクションで新しい `YAKU_ANSWER_RECORD_LIMIT` 件より古い行を消す
 * 3. その日の利用として記録する（`recordActivityDay`）
 *
 * 判定は端末が行ったものをそのまま受ける（盤面を受け取らないので、サーバーで
 * 採点し直せない。見るのは本人だけ）。同じ解答の再送は別の行になるため、送信側は再送しない。
 *
 * @param body 要求の本文（未検証）
 * @param source 届いた入口（由来の記録だけに使う）
 */
export async function recordYakuAnswer(
  userId: string,
  body: unknown,
  source: PracticeProblemSource,
): Promise<RecordYakuAnswerResult> {
  const record = parseYakuAnswerRecord(body);
  if (!record) return { ok: false, error: "invalid" };
  try {
    await db.transaction(async (tx) => {
      // 退会受付との共有ロックを先に取り、同じ人の保存・全消去だけ直列化する。
      if (!(await lockAccountForWrite(tx, userId))) return;
      await lockByKey(tx, "yaku-answers", userId);
      await tx.insert(yakuAnswerRecords).values({
        userId,
        correct: [...record.correct],
        missed: [...record.missed],
        wrong: [...record.wrong],
        source,
      });
      const stale = tx
        .select({ id: yakuAnswerRecords.id })
        .from(yakuAnswerRecords)
        .where(eq(yakuAnswerRecords.userId, userId))
        .orderBy(desc(yakuAnswerRecords.answeredAt), desc(yakuAnswerRecords.id))
        .offset(YAKU_ANSWER_RECORD_LIMIT);
      await tx
        .delete(yakuAnswerRecords)
        .where(
          and(
            eq(yakuAnswerRecords.userId, userId),
            inArray(yakuAnswerRecords.id, stale),
          ),
        );
    });
    recordActivityDay(userId);
    return { ok: true };
  } catch (error) {
    logExternalError("recordYakuAnswer", "役の解答の記録に失敗", error);
    return { ok: false, error: "saveFailed" };
  }
}

/**
 * 利用者の残っている記録を役ごとに数える（本人にだけ返すこと）
 * 役の解答集計の取得
 *
 * 読むのは新しい `YAKU_ANSWER_RECORD_LIMIT` 件まで（保存のたびに古い行を消すが、
 * 並行した保存で一時的に超えた分を数えない）。この版が知らない役 ID は数えない。
 */
export async function getYakuAnswerSummary(
  userId: string,
): Promise<YakuAnswerSummary> {
  const rows = await db
    .select({
      correct: yakuAnswerRecords.correct,
      missed: yakuAnswerRecords.missed,
      wrong: yakuAnswerRecords.wrong,
    })
    .from(yakuAnswerRecords)
    .where(eq(yakuAnswerRecords.userId, userId))
    .orderBy(desc(yakuAnswerRecords.answeredAt), desc(yakuAnswerRecords.id))
    .limit(YAKU_ANSWER_RECORD_LIMIT);
  const ids = (values: readonly string[]) => values.filter(isAnswerYakuId);
  return tallyYakuAnswers(
    rows.map((row) => ({
      correct: ids(row.correct),
      missed: ids(row.missed),
      wrong: ids(row.wrong),
    })),
  );
}

/**
 * 利用者の記録をすべて消す（本人の操作。何度呼んでも同じ結果）
 * 役の解答記録の全消去
 */
export async function clearYakuAnswers(userId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await lockByKey(tx, "yaku-answers", userId);
    await tx
      .delete(yakuAnswerRecords)
      .where(eq(yakuAnswerRecords.userId, userId));
  });
}
