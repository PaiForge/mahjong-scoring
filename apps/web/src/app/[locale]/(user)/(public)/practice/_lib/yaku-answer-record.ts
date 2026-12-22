import { archiveSendOutcomeOf } from "@mahjong-scoring/features/practice/archive/mobile-api";
import {
  createProblemArchiveQueue,
  type ArchiveSendOutcome,
} from "@mahjong-scoring/features/practice/archive/problem-archive-queue";
import { YAKU_ANSWERS_API_PATH } from "@mahjong-scoring/features/yaku-weakness/mobile-api";
import type { YakuAnswerRecord } from "@mahjong-scoring/features/yaku-weakness/record";

/**
 * 役の解答の記録の送信（web）
 * 役の解答記録の送信
 *
 * 役を選んで答えた解答の、役ごとの結果を `POST /api/yaku-answers` へ送る。マイページの
 * 「苦手な役」がこれを集計する。送信は待たず、失敗しても練習を止めない — 出題した問題の
 * 保存（`problem-archive.ts`）と同じ送信キュー（順番に 1 件ずつ・再送は 1 回・あふれたら
 * 捨てる）を、別の列として持つ。取りこぼした解答は分析の母数から 1 回減るだけ。
 *
 * ログイン状態は調べずに送る（未ログインは API が何も保存せずに 204 を返す）。
 */
async function sendRecord(
  body: string,
  signal: AbortSignal,
): Promise<ArchiveSendOutcome> {
  try {
    const response = await fetch(YAKU_ANSWERS_API_PATH, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      signal,
    });
    return archiveSendOutcomeOf(response.status);
  } catch {
    return "retry";
  }
}

const queue = createProblemArchiveQueue<string>({ send: sendRecord });

/** 役の解答 1 回分の結果を送信の列に積む（例外を投げない） */
export function recordYakuAnswer(record: YakuAnswerRecord): void {
  try {
    queue.enqueue(JSON.stringify(record));
  } catch (error) {
    console.warn("yaku answer record enqueue failed", error);
  }
}
