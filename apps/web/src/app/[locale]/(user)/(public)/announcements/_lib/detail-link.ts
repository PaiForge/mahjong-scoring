import { getTranslations } from "next-intl/server";

import { resolveNavTargetFor } from "@/app/[locale]/(user)/_components/_lib/locale-nav-target";
import {
  DEFAULT_LOCALE,
  type SupportedLocale,
} from "@mahjong-scoring/features/i18n/locales";

import type { AnnouncementDetailLink } from "../_components/announcement-text-list";

/**
 * お知らせの行の、詳細リンクの張り方
 * お知らせ詳細リンクの決定
 *
 * 日本語は undefined（`AnnouncementTextList` の既定。行のリンクの出力を
 * 変えない）。それ以外の言語は同じ言語の詳細（`/en/announcements/<slug>`）へ
 * 張る。英語の詳細はテンプレートで公開済みなので `crossLocale` は立たず、
 * 「日本語のみ」の印も付かない（ラベルは型が求めるので渡しておく）。
 * 一覧ページと、通知ページの「お知らせ」タブが使う。
 */
export async function announcementDetailLinkFor(
  locale: SupportedLocale,
): Promise<AnnouncementDetailLink | undefined> {
  if (locale === DEFAULT_LOCALE) return undefined;
  const tNav = await getTranslations("nav");
  return {
    targetFor: (path) => resolveNavTargetFor(path, locale),
    japaneseOnlyLabel: tNav("language.japaneseOnly"),
  };
}
