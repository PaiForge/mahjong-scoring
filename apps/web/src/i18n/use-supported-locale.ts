import { useLocale } from "next-intl";

import {
  supportedLocaleOrDefault,
  type SupportedLocale,
} from "@mahjong-scoring/features/i18n/locales";

/**
 * 今のページの言語（クライアント部品と、両方の木で描く部品）
 * ページ言語取得
 *
 * next-intl の `useLocale()` は string を返すので、対応言語に絞る（サーバーの
 * `currentLocale()` と同じ規則。未対応の値は既定の言語）。言語で表示や行き先を
 * 分ける部品はこれで言語を取り、部品ごとに絞り込みを書かない。
 *
 * `"use client"` は付けない。呼び出し元のクライアント部品に取り込まれて動く。
 */
export function useSupportedLocale(): SupportedLocale {
  return supportedLocaleOrDefault(useLocale());
}
