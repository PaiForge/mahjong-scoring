/**
 * お知らせの一覧・詳細の言語ごとの引き方
 * お知らせの言語別取得
 *
 * web の一覧・詳細、ダッシュボード、アプリ向け API が同じ規則で引くための入口。
 * 経路ごとに分岐を書くと、片方だけ fallback の有無が変わって「web の英語には
 * 出ないお知らせがアプリの英語には出る」といった食い違いになる。
 *
 * @design 日本語は fallback 付き、それ以外はその言語の行だけ
 * 日本語（`DEFAULT_LOCALE`）は fallback 付きのクエリ（slug ごとに
 * 要求言語 → 日本語 → その他で 1 件を選び、件数は `COUNT(DISTINCT slug)`）。
 *
 * 日本語以外は、その言語で書いて公開した行だけ（`*Exact`）。件数も同じ行だけを
 * 数える（一覧に出ない行を数えるとページ送りに空のページが生まれる）。英語の行が
 * 無い slug の詳細は null にし、日本語の本文へ fallback しない — 英語の画面に
 * 日本語の本文を混ぜないため。
 */
import type { Announcement } from "@/lib/db";
import { resolvePagination } from "@/lib/pagination";
import { ANNOUNCEMENTS_PER_PAGE } from "@mahjong-scoring/features/announcements/listing";
import {
  DEFAULT_LOCALE,
  type SupportedLocale,
} from "@mahjong-scoring/features/i18n/locales";

import {
  getPublishedAnnouncement,
  getPublishedAnnouncementCount,
  getPublishedAnnouncementCountExact,
  getPublishedAnnouncementExact,
  getPublishedAnnouncementsExact,
  getPublishedAnnouncementsPaginated,
  publishedAnnouncementSlugs,
  publishedAnnouncementSlugsExact,
} from "./queries";

/**
 * 一覧のページ送りに使う件数
 *
 * 日本語は slug の数（fallback 付き）、それ以外はその言語の公開行の数。
 *
 * @param locale - ページの言語
 */
export function countAnnouncementsFor(
  locale: SupportedLocale,
): Promise<number> {
  return locale === DEFAULT_LOCALE
    ? getPublishedAnnouncementCount()
    : getPublishedAnnouncementCountExact(locale);
}

/**
 * 一覧の 1 ページ分のお知らせ
 *
 * 日本語は fallback 付き、それ以外はその言語の公開行だけ
 * （{@link countAnnouncementsFor} と同じ母集団）。
 *
 * @param locale - ページの言語
 * @param limit - 取得件数
 * @param offset - 読み飛ばす件数
 */
export function listAnnouncementsFor(
  locale: SupportedLocale,
  limit: number,
  offset: number,
): Promise<Announcement[]> {
  return locale === DEFAULT_LOCALE
    ? getPublishedAnnouncementsPaginated(locale, limit, offset)
    : getPublishedAnnouncementsExact(locale, limit, offset);
}

/** お知らせの一覧の 1 ページ */
export interface AnnouncementPage {
  readonly items: readonly Announcement[];
  readonly totalPages: number;
  readonly currentPage: number;
}

/**
 * お知らせの一覧の n ページ目。範囲外は最後のページに丸める
 * お知らせ一覧ページ取得
 *
 * 件数を先に取ってページを確定してから行を引く（範囲外の OFFSET で空の一覧を
 * 掴まないため）。通知ページの「お知らせ」タブとアプリ向け API が使う。
 * 一覧ページ（`/announcements`）は範囲外を 404 にするので使わない。
 *
 * @param locale - 画面の言語
 * @param requestedPage - 要求されたページ番号（1 始まり）
 */
export async function getAnnouncementPageFor(
  locale: SupportedLocale,
  requestedPage: number,
): Promise<AnnouncementPage> {
  const { currentPage, totalPages, limit, offset } = resolvePagination(
    requestedPage,
    await countAnnouncementsFor(locale),
    ANNOUNCEMENTS_PER_PAGE,
  );
  const items = await listAnnouncementsFor(locale, limit, offset);
  return { items, totalPages, currentPage };
}

/**
 * その言語の一覧に並ぶ slug を引く副問い合わせ
 *
 * {@link listAnnouncementsFor} と同じ母集団。お知らせの未読を数えるときに使い、
 * 画面の一覧に並ばないお知らせ（英語で公開していないもの等）の未読でベルが
 * 点いたままになるのを防ぐ。
 *
 * @param locale - 画面の言語
 */
export function listedAnnouncementSlugsFor(locale: SupportedLocale) {
  return locale === DEFAULT_LOCALE
    ? publishedAnnouncementSlugs()
    : publishedAnnouncementSlugsExact(locale);
}

/**
 * 詳細ページのお知らせ（無ければ null。呼び出し側が 404 にする）
 *
 * 日本語は fallback 付き（従来どおり）。それ以外はその言語の行だけで、
 * 日本語の行しか無い slug は null になる。どちらのクエリも `cache()` 付きで、
 * `generateMetadata` と page 本体から呼んでもリクエスト内で 1 回に畳まれる。
 *
 * @param slug - お知らせの slug
 * @param locale - ページの言語
 */
export function findAnnouncementFor(
  slug: string,
  locale: SupportedLocale,
): Promise<Announcement | null> {
  return locale === DEFAULT_LOCALE
    ? getPublishedAnnouncement(slug, locale)
    : getPublishedAnnouncementExact(slug, locale);
}
