/**
 * お知らせの行のテスト用ファクトリ
 * お知らせの行フィクスチャ
 *
 * 全列を埋めた 1 行を返す。既定は「公開済み・固定なしの日本語のお知らせ」。
 * 判定が日時・言語・slug に依るテストは、依存する値を overrides で明示して渡す
 * （既定に頼らない）。
 *
 * このモジュールはテスト専用。アプリ本体から import しないこと。
 */
import type { Announcement } from "@/lib/db";

export function makeAnnouncement(
  overrides: Partial<Announcement> = {},
): Announcement {
  const publishedAt = new Date("2026-10-01T00:00:00.000Z");
  return {
    id: "announcement-1",
    slug: "update",
    title: "更新のお知らせ",
    content: "本文",
    locale: "ja",
    status: "published",
    pinnedAt: null,
    publishedAt,
    createdAt: publishedAt,
    updatedAt: publishedAt,
    ...overrides,
  };
}
