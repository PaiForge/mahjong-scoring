/**
 * 通知
 *
 * @description ログインユーザー本人への通知を 2 つのタブで出す。「あなた宛て」は
 *   Pro プランの出来事（購入完了・期限切れ・運営からの付与・取り消し）、
 *   「お知らせ」は運営からのお知らせ（公開中のものを全部、`/announcements` と同じ
 *   並びで）。未読は太字 + 緑の点。ヘッダーのベル（`NotificationBell`）がここへ送る。
 *
 * @design 「すべて既読にする」と件数は、表示中のタブのものだけ
 * もう一方のタブにある未読は見えていないので、まとめて消すと気づかないまま失う。
 * 見えていない側の未読はタブの点で知らせる。
 *
 * @flow ベル / マイページの「通知」 → 「あなた宛て」 → 行を押す（既読になり、
 *   プラン状況へ） / 「お知らせ」（`?tab=announcements`） → 行を押す（詳細を開くと
 *   既読になる） / 「すべて既読にする」 → ページ送り（`?page=`）
 */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AnnouncementTextList } from "@/app/[locale]/(user)/(public)/announcements/_components/announcement-text-list";
import { announcementDetailLinkFor } from "@/app/[locale]/(user)/(public)/announcements/_lib/detail-link";
import { LinkRowList } from "@/app/[locale]/(user)/_components/link-row";
import { PaginationNav } from "@/app/[locale]/(user)/_components/pagination-nav";
import { createPrivateMetadata } from "@/app/_lib/metadata";
import {
  type AnnouncementPage,
  getAnnouncementPageFor,
} from "@/lib/announcements/locale-queries";
import { requireConfirmedUser } from "@/lib/auth";
import { parsePageParam } from "@/lib/pagination";
import { listUnreadAnnouncementSlugs } from "@/lib/notifications/announcements";
import {
  countUnreadNotifications,
  listNotifications,
  type NotificationPage,
} from "@/lib/notifications/queries";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";
import {
  DEFAULT_NOTIFICATION_TAB,
  isNotificationTab,
} from "@mahjong-scoring/features/notifications/tabs";

import { MarkAllReadButton } from "./_components/mark-all-read-button";
import { NotificationItem } from "./_components/notification-item";
import { NotificationTabs } from "./_components/notification-tabs";
import { notificationsPageHref } from "./_lib/notifications-href";
import { MYPAGE_NOTIFICATIONS_PATH } from "@mahjong-scoring/features/routes";
import { MypageSubpageLayout } from "../_components/mypage-subpage-layout";
import { prepareRouteLocale } from "@/i18n/route-locale";

import { confirmedGuardOptions } from "../../_lib/guard-options";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/mypage/notifications">): Promise<Metadata> {
  const locale = await prepareRouteLocale(params, "/mypage/notifications");
  return createPrivateMetadata("notifications", "pageTitle", { locale });
}

interface NotificationsPageProps {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function NotificationsPage({
  params: routeParams,
  searchParams,
}: NotificationsPageProps &
  Pick<PageProps<"/[locale]/mypage/notifications">, "params">) {
  const locale = await prepareRouteLocale(routeParams, "/mypage/notifications");
  const { user } = await requireConfirmedUser(
    confirmedGuardOptions(MYPAGE_NOTIFICATIONS_PATH, locale),
  );
  const params = await searchParams;
  const page = parsePageParam(params.page);
  // 知らない値・複数の値は開いたときのタブにする
  const tab = isNotificationTab(params.tab)
    ? params.tab
    : DEFAULT_NOTIFICATION_TAB;

  // 未読は両方のタブの分を引く（見ていない側にも点を付けるため）。一覧は
  // 表示中のタブだけ
  const [t, personalUnread, unreadSlugs, personal, announcements] =
    await Promise.all([
      getTranslations("notifications"),
      countUnreadNotifications(user.id),
      listUnreadAnnouncementSlugs(user.id, locale),
      tab === "personal" ? listNotifications(user.id, page) : undefined,
      tab === "announcements"
        ? getAnnouncementPageFor(locale, page)
        : undefined,
    ]);
  const unreadCounts = {
    personal: personalUnread,
    announcements: unreadSlugs.length,
  };
  const unreadCount = unreadCounts[tab];
  const listed = personal ?? announcements;

  return (
    <MypageSubpageLayout title={t("pageTitle")}>
      <div className="space-y-6">
        <NotificationTabs
          current={tab}
          unreadCounts={unreadCounts}
          locale={locale}
        />

        <div className="space-y-4">
          {/* 未読数とボタンの行。未読が無ければ行ごと出さない（空の行を残すと、
            タブと一覧の間に理由の分からない隙間が空く） */}
          {unreadCount > 0 && (
            <div className="flex min-h-9 items-center justify-between gap-4">
              <p className="text-sm text-surface-600">
                {t("unreadCount", { count: unreadCount })}
              </p>
              <MarkAllReadButton tab={tab} />
            </div>
          )}

          {personal && <PersonalList page={personal} />}
          {announcements && (
            <AnnouncementList
              page={announcements}
              unreadSlugs={unreadSlugs}
              locale={locale}
            />
          )}

          {listed && (
            <PaginationNav
              currentPage={listed.currentPage}
              totalPages={listed.totalPages}
              buildHref={(p) => notificationsPageHref(tab, p, locale)}
            />
          )}
        </div>
      </div>
    </MypageSubpageLayout>
  );
}

/** 「あなた宛て」の一覧。0 件なら何が届くのかを添える */
async function PersonalList({ page }: { readonly page: NotificationPage }) {
  const t = await getTranslations("notifications");

  if (page.items.length === 0) {
    return (
      <div className="space-y-2 py-8 text-center">
        <p className="text-sm font-bold text-foreground">{t("empty")}</p>
        <p className="text-xs leading-relaxed text-surface-500">
          {t("emptyHint")}
        </p>
      </div>
    );
  }

  return (
    <LinkRowList>
      {page.items.map((notification) => (
        <NotificationItem key={notification.id} notification={notification} />
      ))}
    </LinkRowList>
  );
}

/** 「お知らせ」の一覧。お知らせのページと同じ行に、未読の印を足す */
async function AnnouncementList({
  page,
  unreadSlugs,
  locale,
}: {
  readonly page: AnnouncementPage;
  readonly unreadSlugs: readonly string[];
  readonly locale: SupportedLocale;
}) {
  const [t, tNotifications, detailLink] = await Promise.all([
    getTranslations("announcements"),
    getTranslations("notifications"),
    announcementDetailLinkFor(locale),
  ]);

  if (page.items.length === 0) {
    return (
      <p className="py-8 text-center text-sm font-bold text-foreground">
        {t("empty")}
      </p>
    );
  }

  return (
    <AnnouncementTextList
      announcements={page.items}
      locale={locale}
      pinnedLabel={t("pinned")}
      detailLink={detailLink}
      unread={{
        slugs: new Set(unreadSlugs),
        label: tNotifications("unread"),
      }}
    />
  );
}
