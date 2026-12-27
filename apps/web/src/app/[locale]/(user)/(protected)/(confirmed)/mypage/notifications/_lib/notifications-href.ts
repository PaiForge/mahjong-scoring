import { resolveNavTargetFor } from "@/app/[locale]/(user)/_components/_lib/locale-nav-target";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";
import {
  DEFAULT_NOTIFICATION_TAB,
  type NotificationTab,
} from "@mahjong-scoring/features/notifications/tabs";
import { MYPAGE_NOTIFICATIONS_PATH } from "@mahjong-scoring/features/routes";

/**
 * 通知ページの、タブと n ページ目の href（ページの言語のまま）
 * 通知ページhref
 *
 * 開いたときのタブと 1 ページ目はクエリを付けない（ベルやマイページから開く URL と
 * 同じにする）。
 *
 * @param tab - タブ
 * @param page - ページ番号（1 始まり）
 * @param locale - ページの言語
 */
export function notificationsPageHref(
  tab: NotificationTab,
  page: number,
  locale: SupportedLocale,
): string {
  const query = new URLSearchParams({
    ...(tab !== DEFAULT_NOTIFICATION_TAB && { tab }),
    ...(page > 1 && { page: String(page) }),
  }).toString();
  return resolveNavTargetFor(
    query === ""
      ? MYPAGE_NOTIFICATIONS_PATH
      : `${MYPAGE_NOTIFICATIONS_PATH}?${query}`,
    locale,
  ).href;
}
