import { iosAppStoreUrl } from "@/config";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";

/** アプリを配る端末の種類 */
export type MobilePlatform = "ios" | "android";

/**
 * 端末の種類ごとのストアのページ
 * ストアURL表
 *
 * 値の無い端末にはアプリの入手を案内しない（Android 版はまだストアに無い）。
 * Android 版を出したら `android` に Google Play のページを組む関数を入れる —
 * 上端のアプリ入手バナーはそれだけで Android にも出る。
 */
const STORE_URLS: Readonly<
  Record<MobilePlatform, ((locale: SupportedLocale) => string) | undefined>
> = {
  ios: iosAppStoreUrl,
  android: undefined,
};

/**
 * User-Agent から端末の種類を判定する
 * 端末判定
 *
 * iPhone（と iPod touch）だけを iOS とみなす。iPad は対象にしない — アプリは
 * iPad に対応しておらず（`apps/mobile/app.json` の `supportsTablet: false`）、
 * iPadOS の Safari は既定で Mac の UA を名乗るので、そもそも UA では見分けられない。
 * iOS のブラウザはどれも WebKit で UA に `iPhone` を含むので、Safari・Chrome
 * （`CriOS`）・Firefox（`FxiOS`）・アプリ内ブラウザ（LINE・X 等）を区別しない。
 *
 * @param userAgent - `navigator.userAgent`
 * @returns 端末の種類。スマホでなければ `undefined`
 */
export function detectMobilePlatform(
  userAgent: string,
): MobilePlatform | undefined {
  if (/\b(?:iPhone|iPod)\b/.test(userAgent)) return "ios";
  if (/\bAndroid\b/.test(userAgent)) return "android";
  return undefined;
}

/**
 * この端末に案内するストアのページを決める
 * ストアURL解決
 *
 * @param userAgent - `navigator.userAgent`
 * @param locale - ページの言語（ストアの国を決める。`iosAppStoreUrl` 参照）
 * @returns ストアのページの URL。案内する先が無い端末では `undefined`
 */
export function resolveAppStoreUrl(
  userAgent: string,
  locale: SupportedLocale,
): string | undefined {
  const platform = detectMobilePlatform(userAgent);
  if (platform === undefined) return undefined;
  return STORE_URLS[platform]?.(locale);
}
