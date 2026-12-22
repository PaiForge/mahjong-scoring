import { archiveSendOutcomeOf } from "@mahjong-scoring/features/practice/archive/mobile-api";
import {
  createProblemArchiveQueue,
  type ArchiveSendOutcome,
} from "@mahjong-scoring/features/practice/archive/problem-archive-queue";
import { MOBILE_YAKU_ANSWERS_API_PATH } from "@mahjong-scoring/features/yaku-weakness/mobile-api";
import type { YakuAnswerRecord } from "@mahjong-scoring/features/yaku-weakness/record";

import { callMobileApi } from "../../auth/api-client";

/**
 * 役の解答の記録の送信（アプリ）
 * 役の解答記録の送信
 *
 * 役を選んで答えた解答の、役ごとの結果を `POST /api/mobile/v1/yaku-answers` へ送る。
 * マイページの「苦手な役」がこれを集計する。送信は待たず、失敗しても練習を止めない —
 * 出題した問題の保存（`problem-archive.ts`）と同じ送信キューを、別の列として持つ。
 * ログインしていなければ通信しない（`callMobileApi` がトークン無しで返す）。
 *
 * @design 利用者に結び付く練習の履歴を送る
 * 送るのは役 ID だけで盤面は含まないが、アカウントに結び付けて保存する。ストアの
 * プライバシーの申告（App Store のラベル・Google Play のデータセーフティ）では
 * 「アプリの機能のために、利用者に結び付けて集める使用状況のデータ」に当たる。
 */
async function sendRecord(
  record: YakuAnswerRecord,
  signal: AbortSignal,
): Promise<ArchiveSendOutcome> {
  const result = await callMobileApi(MOBILE_YAKU_ANSWERS_API_PATH, {
    method: "POST",
    body: record,
    signal,
    retryUnauthorized: false,
  });
  if (result instanceof Response) return archiveSendOutcomeOf(result.status);
  return result === "network" ? "retry" : "drop";
}

const queue = createProblemArchiveQueue<YakuAnswerRecord>({ send: sendRecord });

/** 役の解答 1 回分の結果を送信の列に積む（例外を投げない） */
export function recordYakuAnswer(record: YakuAnswerRecord): void {
  try {
    queue.enqueue(record);
  } catch (error) {
    console.warn("[yaku-answer-record] 送信の登録に失敗した", error);
  }
}
