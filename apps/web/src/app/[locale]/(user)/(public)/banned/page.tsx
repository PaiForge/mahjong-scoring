import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";

import { PageTitle } from "@/app/[locale]/(user)/_components/page-title";
import { ContentContainer } from "@/app/[locale]/(user)/_components/content-container";
import { localizedHref } from "@/i18n/public-path";
import { getAuthenticatedUser } from "../../../../../lib/auth";
import { getLatestBanReason, isUserBanned } from "../../../../../lib/ban";
import { prepareRouteLocale } from "@/i18n/route-locale";

import { bannedPageMetadata } from "./_lib/banned-metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/banned">): Promise<Metadata> {
  const locale = await prepareRouteLocale(params, "/banned");
  return bannedPageMetadata(locale);
}

/**
 * BAN ページ
 *
 * @description BAN されたユーザーに表示されるページ。BAN 理由を表示する。
 * 英語では本人向けの title と noindex を付ける。日本語の head は従来のまま
 * （`bannedPageMetadata`）。
 * @flow 認証チェック → BAN チェック → 最新の BAN 理由を取得して表示。
 * 未認証はページの言語のログインへ、BAN されていなければページの言語のトップへ
 */
export default async function BannedPage({
  params,
}: PageProps<"/[locale]/banned">) {
  const locale = await prepareRouteLocale(params, "/banned");
  const t = await getTranslations("banned");

  // 未認証なら getAuthenticatedUser が今の言語の /sign-in へリダイレクトする
  // （戻り先は付けない。従来どおり、ログイン後はマイページへ）
  const user = await getAuthenticatedUser();

  // BAN されていなければホームへ
  const banned = await isUserBanned(user.id);
  if (!banned) {
    redirect(localizedHref("/", locale));
  }

  const reason = await getLatestBanReason(user.id);

  return (
    <ContentContainer>
      <div className="space-y-4 py-12 text-center">
        <PageTitle>{t("title")}</PageTitle>
        <p className="text-gray-600 dark:text-gray-300">{t("message")}</p>
        {reason && (
          <p className="rounded-lg bg-destructive-subtle px-4 py-3 text-sm text-destructive-strong">
            {t("reason", { reason })}
          </p>
        )}
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {t("contact")}
        </p>
      </div>
    </ContentContainer>
  );
}
