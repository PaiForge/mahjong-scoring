import type { NavTarget } from "@/app/[locale]/(user)/_components/_lib/locale-links";
import { clientNavTarget } from "@/i18n/translated-publications";
import { buildSignInHref } from "@/lib/redirect";
import {
  DEFAULT_LOCALE,
  type SupportedLocale,
} from "@mahjong-scoring/features/i18n/locales";

/**
 * ログインへの導線の先
 * ログイン導線解決
 *
 * 日本語では渡された `japanesePath`（今までの href）をそのまま使う。
 * それ以外の言語では、ログインのあとに今のページへ戻れるよう `?redirect=` に
 * `returnTo`（今のページの公開 URL。英語なら `/en/...`）を載せる。ログインが
 * その言語で未公開なら日本語のログインへ「日本語のみ」として送る — 登録・ログインは
 * 言語をまたいでも成立し、戻り先が英語のページなら英語へ戻れる。
 *
 * @param locale - リンクを置くページの言語
 * @param returnTo - ログインのあとに戻す公開 URL（`/en/practice` 等）
 * @param japanesePath - 日本語のページで使う href（既定は `/sign-in`）
 */
export function signInNavTarget(
  locale: SupportedLocale,
  returnTo: string,
  japanesePath = "/sign-in",
): NavTarget {
  if (locale === DEFAULT_LOCALE)
    return { href: japanesePath, crossLocale: false };
  return clientNavTarget(buildSignInHref(returnTo), locale);
}
