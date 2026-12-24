/**
 * 利用した日の記録（書き込み）
 * 利用日記録
 *
 * @description
 * ログイン済みの利用者が機能を使ったとき、その日（JST）の行を表 `user_activity_days` に
 * 1 人 1 日 1 行で残す。管理画面のアクティブユーザー（`app/admin/_lib/dashboard/
 * active-users.ts`）がこの表だけを数える。表の方針は表の TSDoc。
 *
 * @design 「使った」と数える操作（{@link recordActivityDay} を呼ぶ場所）
 * web とアプリのどちらから来ても同じ本体を通る場所で呼ぶ。
 *
 * - 和了形・聴牌形の点数計算で 1 問始めた（`beginUserQuota`。回数無制限の人も通る）
 * - 出題された問題が保存された（`POST /api/practice-problems` とアプリ向けの同じ入口。
 *   アプリは自分のストアで Pro を売っていないと回数の API を呼ばないので、こちらで拾う）
 * - 役を選んで答えた（`recordYakuAnswer`）
 * - チャレンジ・昇級試験を始めた（`beginAttempt`。昇級試験は成績の行を残さないので、
 *   完了ではなく開始で数える）
 * - レッスンを完了した（`recordLessonCompletions`）
 * - 本日の問題に解答した（`recordDailyProblemAnswer`）
 *
 * 数えないもの: ページを開いただけ・ログインしただけ・未ログインの利用。サーバーと
 * 通信しない練習（上のどれにも当たらない練習のトレーニング）も数えられない。
 *
 * @design 応答の後に書き、失敗しても元の操作を止めない
 * 人数を数えるための記録で、練習や解答の成否とは関係が無い。`after()` で応答の後に
 * 書き、失敗はログにだけ残す（その日の次の操作で書き直す）。
 */
import "server-only";

import { after } from "next/server";

import { jstDayKey } from "@mahjong-scoring/features/jst";

import { userActivityDays } from "../db/schema";
import { logExternalError } from "../log-error";
import { writeAsAccount } from "../users/account-write-lock";

/** インスタンスの中で覚えておく人数の上限（超えたら忘れて数え直す） */
const MAX_REMEMBERED_USERS = 10_000;

/**
 * このインスタンスが最後に書いた日（ユーザー ID → JST の日付）
 *
 * 1 問ごとに DB へ書きに行かないための間引き。インスタンスごとに別々で、再起動で
 * 消える。通り抜けた分は主キーの `ON CONFLICT DO NOTHING` が 1 行に揃える。
 */
const lastWrittenDay = new Map<string, string>();

/**
 * このインスタンスで書く番か（書くなら覚える）
 * 利用日記録の間引き
 *
 * 同じ人は JST の 1 日に 1 回だけ通す。
 */
export function claimActivityDayWrite(userId: string, day: string): boolean {
  if (lastWrittenDay.get(userId) === day) return false;
  if (lastWrittenDay.size >= MAX_REMEMBERED_USERS) lastWrittenDay.clear();
  lastWrittenDay.set(userId, day);
  return true;
}

/** テスト用: インスタンスの中の間引きを空にする */
export function resetActivityDayWritesForTest(): void {
  lastWrittenDay.clear();
}

/**
 * 利用した日を 1 行に書く（その日の行があれば何もしない）
 * 利用日書き込み
 *
 * 退会とは `writeAsAccount` で直列にする。退会を受け付けた人の行は作らず、受付の前に
 * 書き始めた分は退会の工程（`deleteAccountData`）が消す。
 *
 * @param day - JST の日付キー（`jstDayKey`）
 * @returns 書いたか（退会を受け付けた後なら false）
 */
export async function writeActivityDay(
  userId: string,
  day: string,
): Promise<boolean> {
  const { written } = await writeAsAccount(userId, (tx) =>
    tx.insert(userActivityDays).values({ userId, day }).onConflictDoNothing(),
  );
  return written;
}

/**
 * ログイン済みの利用者が機能を使ったことを、今日（JST）の利用として記録する
 * 利用日記録
 *
 * 呼ぶ場所の一覧はモジュールの TSDoc。認証を済ませた本人の ID で呼ぶこと。
 * 何も返さず、失敗も投げない。
 *
 * @param userId - 認証を通ったユーザーの ID
 * @param now - 「今」として扱う時刻
 */
export function recordActivityDay(
  userId: string,
  now: Date = new Date(),
): void {
  const day = jstDayKey(now);
  if (!claimActivityDayWrite(userId, day)) return;
  try {
    after(async () => {
      try {
        await writeActivityDay(userId, day);
      } catch (error) {
        lastWrittenDay.delete(userId);
        logExternalError(
          "recordActivityDay",
          "failed to record activity day",
          error,
        );
      }
    });
  } catch (error) {
    // `after()` は要求の外で呼ぶと投げる。記録のために元の操作を落とさない
    lastWrittenDay.delete(userId);
    logExternalError(
      "recordActivityDay",
      "failed to schedule activity day",
      error,
    );
  }
}
