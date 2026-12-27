import { Linking } from "react-native";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";
import { webLocalePath } from "@mahjong-scoring/features/i18n/web-locale-path";

import { SITE_URL } from "./app-site-url";

/**
 * web のページを、アプリの言語に合わせて端末のブラウザで開く
 * webページを開く
 *
 * 規約・プライバシーポリシー・お問い合わせなど、アプリに画面を持たないページの
 * 入口が使う。英語なら `/en` の下を開く（`webLocalePath`）。開けなかったときは
 * 何もしない（結果を待たない）。
 *
 * @param path - 言語に依らないパス（`/terms` 等）
 * @param locale - アプリの言語
 */
export function openWebPage(path: string, locale: SupportedLocale): void {
  void Linking.openURL(`${SITE_URL}${webLocalePath(path, locale)}`);
}
