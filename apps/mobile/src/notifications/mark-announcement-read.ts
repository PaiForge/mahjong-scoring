import { markNotificationsRead } from "./notifications-api";
import {
  forgetAnnouncementRead,
  noteAnnouncementRead,
} from "./unread-announcements";

/**
 * 開いたお知らせを既読にする
 * お知らせ既読化
 *
 * 一覧の行を押したときではなく、お知らせの画面を開いたときに呼ぶ — ホームの一覧や
 * 本文のリンクから開いても、読んだことに変わりは無い（web と同じ）。
 *
 * 印は通信を待たずに消す。未読と分かっているものだけを送ることはしない — 手元の
 * 未読は前に画面を開いたときの値で、その後に届いたお知らせを通知以外の場所から
 * 開くと消し損ねる。失敗は伝えない（読むことを妨げず、次に開いたときにまた消せる）。
 */
export async function markAnnouncementRead(
  userId: string,
  slug: string,
): Promise<void> {
  noteAnnouncementRead(userId, slug);
  const result = await markNotificationsRead(userId, { announcement: slug });
  if ("error" in result) forgetAnnouncementRead(userId, slug);
}
