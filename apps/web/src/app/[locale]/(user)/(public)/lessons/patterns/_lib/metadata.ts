import type { Metadata } from "next";

import {
  createNamespaceMetadata,
  type MetadataLocaleOptions,
} from "@/app/_lib/metadata";
import { jstDayStartIso } from "@mahjong-scoring/features/jst";
import {
  tehaiPatternGuideHref,
  tehaiPatternGuideOf,
  type TehaiPatternGuideKey,
} from "@mahjong-scoring/features/tehai-patterns/guides";

/**
 * 手牌パターンの解説ページの metadata を生成する
 * 手牌パターン解説メタデータ生成
 *
 * canonical のパスと辞書のキー（`tehaiPatternGuides.pages.<key>.metaTitle` /
 * `metaDescription`）をどちらもパターンのキーから導出する。og:type は article で、
 * 公開日はレジストリの `publishedAt`（Article の JSON-LD と同じ値）。
 *
 * title は h1（パターンの名前）と別に持つ。パターンの名前はアプリの中の呼び名で、
 * 検索される言葉（「平和 つかない」「ピンフ 30符」）を含まないことがあるため、
 * title と description は「何が分かるページか」を検索の言葉で書く。
 *
 * @param key - 解説ページを持つ手牌パターンのキー
 * @param options - 言語（省略時は日本語）
 */
export async function createTehaiPatternGuideMetadata(
  key: TehaiPatternGuideKey,
  options: MetadataLocaleOptions = {},
): Promise<Metadata> {
  const base = await createNamespaceMetadata("tehaiPatternGuides", {
    // 例: tehaiPatternGuides.pages.pinfu-kuzure.metaTitle
    title: `pages.${key}.metaTitle`,
    description: `pages.${key}.metaDescription`,
    path: tehaiPatternGuideHref(key),
    ...options,
  });
  return {
    ...base,
    openGraph: {
      ...base.openGraph,
      type: "article",
      publishedTime: jstDayStartIso(tehaiPatternGuideOf(key).publishedAt),
    },
  };
}
