import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";
import { normalizeSiteUrl } from "@mahjong-scoring/features/site-url";

/**
 * サイト URL（canonical・sitemap・認証コールバック等で使用）
 * サイトURL設定
 *
 * 未設定・空・不正値なら本番 URL（`normalizeSiteUrl`）。ローカル開発では
 * `.env.example` 由来の `.env.local` が `http://mahjong.localhost:3200` を設定する。
 * プレビュー環境で自分自身の URL を指したいときは環境ごとに
 * `NEXT_PUBLIC_SITE_URL` を設定すること。
 */
export const SITE_URL = normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);

/**
 * 運営者のコーポレートサイト
 * コーポレートサイトURL
 *
 * 運営者情報ページの導線と、Organization の構造化データ（`parentOrganization`）が
 * 指す先。1 箇所に持ち、どちらかだけ古い URL を指し続けないようにする。
 */
export const CORPORATE_SITE_URL = "https://www.fuji.llc/";

/**
 * iOS アプリの App Store Connect の数値の App ID
 * iOSアプリID
 *
 * `apps/mobile/eas.json` の `ascAppId` と同じ値。App Store のページの URL
 * （`iosAppStoreUrl`）を組む。
 *
 * iOS の Smart App Banner（`<meta name="apple-itunes-app">`）は置かない。
 * Safari にしか出ないため、端末とブラウザを問わず出る自前の帯
 * （`AppInstallBanner`）に揃えた。
 */
export const IOS_APP_STORE_ID = "6820905974";

/**
 * iOS アプリの App Store のページ
 * iOSアプリURL
 *
 * App Store のバッジと QR コードの行き先。アプリ名の部分（URL の slug）は
 * App Store が名前の変更に合わせて変えるので持たず、ID だけで組む。
 *
 * 日本語のページは日本のストア（`/jp/`）を指す。英語のページは国を付けない —
 * 国の無い URL は開いた人の国のストアへ App Store が振り分けるので、英語で読む
 * 人がどの国にいてもその国のページ（英語の掲載情報）に着く。`/us/` に固定すると
 * 米国以外の人が他国のストアに着き、入手できない。
 *
 * @param locale - ページの言語
 * @returns App Store のアプリのページの URL
 */
export function iosAppStoreUrl(locale: SupportedLocale): string {
  return locale === "ja"
    ? `https://apps.apple.com/jp/app/id${IOS_APP_STORE_ID}`
    : `https://apps.apple.com/app/id${IOS_APP_STORE_ID}`;
}
