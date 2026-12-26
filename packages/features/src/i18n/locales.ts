/**
 * アプリのロケール定義
 *
 * @description
 * 現状 UI のロケールは日本語固定だが、将来の多言語対応に備えて
 * 既定ロケールと対応ロケールを一元管理する。お知らせ等のコンテンツは
 * slug + locale で variant を持てるため、ここで定義した SUPPORTED_LOCALES が
 * 管理画面で作成可能なロケールの一覧になる。web（next-intl）とモバイル
 * （use-intl の Provider）が同じ既定ロケールを読む。
 */

/** 既定ロケール（フォールバック先・UI 固定ロケール） */
export const DEFAULT_LOCALE = "ja";

/** 対応ロケール（コンテンツの variant として作成可能なロケール） */
export const SUPPORTED_LOCALES = ["ja", "en"] as const;

const supportedLocaleSet: ReadonlySet<string> = new Set(SUPPORTED_LOCALES);

export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

export function isSupportedLocale(value: string): value is SupportedLocale {
  return supportedLocaleSet.has(value);
}

/**
 * 外から来た値（URL のクエリ等）を対応ロケールとして読む。読めなければ既定の言語
 * 対応ロケールの読み取り
 *
 * @param value - 言語の値。無い（null・undefined）ものと未対応の値は既定の言語にする
 */
export function supportedLocaleOrDefault(
  value: string | null | undefined,
): SupportedLocale {
  return typeof value === "string" && isSupportedLocale(value)
    ? value
    : DEFAULT_LOCALE;
}

/**
 * アプリの言語から、`Intl`（数・金額・日付の書式）に渡す BCP 47 の言語タグへの対応
 * Intlロケールタグ
 *
 * 地域まで付けて書式を固定する（日本語は `ja-JP`、英語は `en-US`）。言語を足すときは
 * ここに 1 行足せば、書式を組む側をすべて追従させられる。
 */
export const INTL_LOCALE_TAGS: Readonly<Record<SupportedLocale, string>> = {
  ja: "ja-JP",
  en: "en-US",
};

/**
 * ロケール優先度に従って best な variant を選ぶ。
 *
 * 優先順位: 要求ロケール → DEFAULT_LOCALE → 配列の先頭。
 * `items` は空でない前提（呼び出し側で保証する）。
 */
export function pickByLocale<T extends { locale: string }>(
  items: T[],
  locale: string,
): T {
  return (
    items.find((item) => item.locale === locale) ??
    items.find((item) => item.locale === DEFAULT_LOCALE) ??
    items[0]
  );
}
