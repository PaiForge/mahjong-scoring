/**
 * 通知の画面のタブ
 * 通知タブ
 *
 * web の通知ページとアプリ（iOS）の通知の画面が同じ 2 つを同じ順に並べる。
 *
 * - `personal` — その人に起きた出来事（Pro の購入・付与・期限切れ・取り消し）
 * - `announcements` — 運営からのお知らせ。未読の印が付いたものだけでなく、
 *   お知らせの一覧（`/announcements`）と同じものを同じ順に全部並べる
 *
 * @design お知らせのタブは、届いた通知ではなくお知らせそのものを並べる
 *
 * 未読を送った分だけを並べると、登録する前や未読を付けずに公開したお知らせが
 * 見つからず、「お知らせ」という名前のタブなのに一部しか無いことになる。
 *
 * @design 開いたときは未読の有無によらず先頭のタブにする
 *
 * 未読のある側を開く案は、開くたびに出る面が変わり、どちらを見ているのかを毎回
 * 確かめることになるので採らなかった。もう一方の未読はタブの点で分かる。
 */
export const NOTIFICATION_TABS = ["personal", "announcements"] as const;
export type NotificationTab = (typeof NOTIFICATION_TABS)[number];

/** 通知の画面を開いたときのタブ */
export const DEFAULT_NOTIFICATION_TAB: NotificationTab = "personal";

/** 値が通知のタブか（URL のクエリや Server Action の引数を読むときに使う） */
export function isNotificationTab(value: unknown): value is NotificationTab {
  return NOTIFICATION_TABS.some((tab) => tab === value);
}
