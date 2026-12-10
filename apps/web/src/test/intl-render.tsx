import {
  render as renderWithoutIntl,
  type RenderOptions,
  type RenderResult,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement, ReactNode } from "react";

import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";
import { messages as enMessages } from "@mahjong-scoring/messages/en";
import { messages } from "@mahjong-scoring/messages/ja";

function JaIntlProvider({ children }: { readonly children: ReactNode }) {
  return (
    <NextIntlClientProvider locale="ja" messages={messages}>
      {children}
    </NextIntlClientProvider>
  );
}

/**
 * 辞書を引くコンポーネントのテスト用 `render`
 * 辞書付きレンダー
 *
 * `next-intl` をモックせず、本番と同じ日本語の辞書で文言まで確かめたい
 * テストで使う。`@testing-library/react` の `render` と同じ引数で、
 * `import { render } from "@/test/intl-render"` に差し替えるだけでよい。
 * 英語でも描くテストは {@link LocaleIntlProvider} で包む。辞書そのものを
 * 差し替えたいテストは `NextIntlClientProvider` を直接書く。
 *
 * このモジュールはテスト専用。
 */
export function render(
  ui: ReactElement,
  options?: Omit<RenderOptions, "wrapper">,
): RenderResult {
  return renderWithoutIntl(ui, { ...options, wrapper: JaIntlProvider });
}

/**
 * 言語の辞書を返す
 * 言語別辞書
 *
 * 日本語は全名前空間、英語は完訳の名前空間の束（本番の `/en` と同じ）。
 * 期待値を辞書から引くテストのために、束ごとの型のまま返す。
 *
 * @param locale - 描く言語
 */
export function messagesIn(
  locale: SupportedLocale,
): typeof messages | typeof enMessages {
  return locale === "en" ? enMessages : messages;
}

/**
 * 言語を選んで本番と同じ辞書で包む Provider
 * 言語別辞書プロバイダー
 *
 * `render`・`renderToString`・牌画像付きの `render` のどれでも使えるよう、
 * 描き方は呼び出し側に任せて Provider だけを渡す。
 */
export function LocaleIntlProvider({
  locale,
  children,
}: {
  readonly locale: SupportedLocale;
  readonly children: ReactNode;
}) {
  return (
    <NextIntlClientProvider locale={locale} messages={messagesIn(locale)}>
      {children}
    </NextIntlClientProvider>
  );
}
