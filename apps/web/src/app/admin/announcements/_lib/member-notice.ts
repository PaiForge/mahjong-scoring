import { and, eq } from "drizzle-orm";

import { AnnouncementStatus } from "@/lib/announcement-status";
import { announcements, db } from "@/lib/db";
import { hasNotifiedAnnouncement } from "@/lib/notifications/announcements";

/**
 * お知らせを会員の未読として送ったかの状態
 * 未読表示の状態
 *
 * フォームの「会員の通知に未読として表示する」の出し方が変わる。
 *
 * - `sent` — 送信済み。もう送れないので、チェックの代わりにその旨を出す
 * - `published` — まだ送っていないが、もう公開している（この slug のどれかの言語版が
 *   公開中）。既定は外す。直した文を保存しただけで、前からあるお知らせが全員の未読に
 *   なるのを防ぐ
 * - `unpublished` — まだどの言語でも公開していない。初めて公開する保存なので既定は入れる
 */
export type MemberNoticeState = "sent" | "published" | "unpublished";

/**
 * お知らせ（slug）の未読表示の状態を調べる
 * 未読表示の状態取得
 *
 * 言語版ごとではなく slug で見る。英訳を後から足すときに、日本語版で送った・公開した
 * ことを引き継ぐため。
 *
 * @param slug - お知らせの slug
 */
export async function getMemberNoticeState(
  slug: string,
): Promise<MemberNoticeState> {
  if (await hasNotifiedAnnouncement(db, slug)) return "sent";
  const [published] = await db
    .select({ id: announcements.id })
    .from(announcements)
    .where(
      and(
        eq(announcements.slug, slug),
        eq(announcements.status, AnnouncementStatus.Published),
      ),
    )
    .limit(1);
  return published ? "published" : "unpublished";
}
