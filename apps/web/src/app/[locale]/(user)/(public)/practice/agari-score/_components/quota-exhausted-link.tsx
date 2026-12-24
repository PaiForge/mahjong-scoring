"use client";

import { useTranslations } from "next-intl";
import { PLAN_PAGE_HREF } from "@mahjong-scoring/features/billing/plans";

import { TEXT_LINK_CLASSES } from "@/app/_components/_lib/link-classes";
import { clientNavTarget } from "@/i18n/translated-publications";
import { buildSignInHref } from "@/lib/redirect";

import { usePageLocale } from "../../_hooks/use-page-locale";

/**
 * 無料枠を使い切った人の次の行き先（ログイン済みならプラン、未ログインならログイン）
 * 無料枠切れのリンク
 *
 * ログインした後は今のページへ戻す。
 */
export function QuotaExhaustedLink({
  signedIn,
}: {
  readonly signedIn: boolean;
}) {
  const t = useTranslations("reference.yaku.practice");
  const locale = usePageLocale();
  const href = signedIn
    ? PLAN_PAGE_HREF
    : buildSignInHref(window.location.pathname + window.location.search);
  return (
    <a className={TEXT_LINK_CLASSES} href={clientNavTarget(href, locale).href}>
      {signedIn ? t("plan") : t("login")}
    </a>
  );
}
