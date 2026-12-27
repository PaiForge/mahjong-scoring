import Link from "next/link";
import { getTranslations } from "next-intl/server";

import {
  TOGGLE_GROUP_CONTAINER_CLASSES,
  toggleTabClasses,
} from "@/app/[locale]/(user)/_components/_lib/toggle-group-classes";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";
import {
  NOTIFICATION_TABS,
  type NotificationTab,
} from "@mahjong-scoring/features/notifications/tabs";

import { notificationsPageHref } from "../_lib/notifications-href";

interface NotificationTabsProps {
  /** 表示中のタブ */
  readonly current: NotificationTab;
  /** タブごとの未読の件数 */
  readonly unreadCounts: Readonly<Record<NotificationTab, number>>;
  readonly locale: SupportedLocale;
}

/**
 * 通知ページのタブ（「あなた宛て」「お知らせ」）
 * 通知タブ
 *
 * リンクで切り替える。タブが URL に載るので、詳細から「戻る」で同じタブに戻れて、
 * ページ送りとも組み合わせられる。未読のあるタブには点を付け、見ていない側の
 * 未読にも気づけるようにする（件数は表示中のタブの上に出す）。
 */
export async function NotificationTabs({
  current,
  unreadCounts,
  locale,
}: NotificationTabsProps) {
  const t = await getTranslations("notifications");

  return (
    <nav
      aria-label={t("tabs.label")}
      className={TOGGLE_GROUP_CONTAINER_CLASSES}
    >
      {NOTIFICATION_TABS.map((tab) => {
        const isCurrent = tab === current;
        return (
          <Link
            key={tab}
            href={notificationsPageHref(tab, 1, locale)}
            scroll={false}
            aria-current={isCurrent ? "page" : undefined}
            className={`gap-2 ${toggleTabClasses(isCurrent)}`}
          >
            {/* キーは tabs.personal / tabs.announcements */}
            {t(`tabs.${tab}`)}
            {unreadCounts[tab] > 0 && (
              <span
                role="img"
                aria-label={t("unread")}
                className={`block size-2 shrink-0 rounded-full ${isCurrent ? "bg-selected-foreground" : "bg-action"}`}
              />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
