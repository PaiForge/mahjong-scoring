import "server-only";

import {
  isLessonChapterSlug,
  type CurriculumChapterSlug,
} from "@mahjong-scoring/features/curriculum/registry";

import { recordActivityDay } from "../activity-days/record";
import { lessonCompletions } from "../db/schema";
import { writeAsAccount } from "../users/account-write-lock";

/**
 * クライアントが送ってきたスラッグを、完了を記録できるレッスンとそれ以外に分ける
 * レッスンスラッグ仕分け
 *
 * コラムは章でも完了を持たないので、不明な slug と同じく弾く。重複は 1 つにまとめる。
 */
export function partitionLessonSlugs(slugs: readonly string[]): {
  readonly completed: readonly CurriculumChapterSlug[];
  readonly rejected: readonly string[];
} {
  const completed: CurriculumChapterSlug[] = [];
  const rejected: string[] = [];
  for (const slug of new Set(slugs)) {
    if (isLessonChapterSlug(slug)) completed.push(slug);
    else rejected.push(slug);
  }
  return { completed, rejected };
}

/**
 * ユーザーのレッスンの完了を冪等に記録する
 * レッスン完了書き込み
 *
 * 退会を受け付けた後には書かない（入口の確認を通った後に退会が受け付け
 * られても、`writeAsAccount` が直列にする）。そのとき false を返す。
 * 画面のキャッシュを捨てるのは呼び出し側（web の Server Action）の役目。
 * 書いたら、その日の利用として記録する（`recordActivityDay`）。
 */
export async function recordLessonCompletions(
  userId: string,
  slugs: readonly CurriculumChapterSlug[],
): Promise<boolean> {
  if (slugs.length === 0) return true;
  const { written } = await writeAsAccount(userId, (tx) =>
    tx
      .insert(lessonCompletions)
      .values(slugs.map((lessonSlug) => ({ userId, lessonSlug })))
      .onConflictDoNothing(),
  );
  if (written) recordActivityDay(userId);
  return written;
}
