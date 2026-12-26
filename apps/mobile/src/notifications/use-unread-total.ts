import { useUnreadAnnouncements } from "./unread-announcements";
import { useUnreadNotifications } from "./unread-notifications";

/**
 * 未読の通知の合計（あなた宛て + お知らせ。web のヘッダーのベルの数字と同じ）
 * 未読合計
 *
 * どちらもストアの値で、読むのはホーム・マイページ・通知の画面。「あなた宛て」を
 * 出さないビルド（`IAP_AVAILABLE` が false）はその件数をストアに載せないので、
 * お知らせだけの数になる。
 */
export function useUnreadTotal(userId: string | undefined): number {
  const personal = useUnreadNotifications(userId)?.unreadCount ?? 0;
  return personal + useUnreadAnnouncements(userId).length;
}
