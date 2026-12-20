import { PRACTICE_MENU_SLUGS } from "@mahjong-scoring/features/practice-menu-types";
import { GLOSSARY_TERM_SLUGS } from "@mahjong-scoring/features/glossary/registry";
import {
  GLOSSARY_PATH,
  glossaryTermHref,
} from "@mahjong-scoring/features/glossary/routes";

import {
  AGARI_SCORE_PRACTICE_HREF,
  ANNOUNCEMENTS_PATH,
  chapterHref,
  DOJO_PATH,
  LEADERBOARD_PATH,
  LESSONS_PATH,
  PRACTICE_PATH,
  REFERENCE_PATH,
  REFERENCE_YAKU_PATH,
  TENPAI_SCORE_PRACTICE_HREF,
} from "@mahjong-scoring/features/routes";
import { CURRICULUM } from "@mahjong-scoring/features/curriculum/registry";
import { practiceHref } from "@mahjong-scoring/features/routes";
import { rankHref } from "@mahjong-scoring/features/routes";
import { RANK_SLUGS } from "@mahjong-scoring/features/ranks/registry";
import { PLAN_PAGE_HREF } from "@mahjong-scoring/features/billing/plans";
import {
  tehaiPatternGuideHref,
  TEHAI_PATTERN_GUIDES,
} from "@mahjong-scoring/features/tehai-patterns/guides";

/**
 * sitemap の静的ルート定義
 * サイトマップ静的ルート
 *
 * `url` は SITE_URL からの相対パスで、ロケール非依存の日本語のパス（トップは ""）。
 * sitemap.ts が changeFrequency / priority ごと消費し、seo-coverage.test.ts が
 * 「掲載ページが実在し canonical を持つ」ことの検査に使う。英語の URL はここに
 * 足さない — sitemap.ts が英語の公開状態（`route-policy.ts`）から同じ項目を
 * `/en` 付きで足す（このモジュールは route-policy に読まれる側で、逆に読むと
 * 循環する）。
 * DB 由来のお知らせ詳細はここに載らない（sitemap.ts が実行時に取得する）。
 */
export const STATIC_SITEMAP_ROUTE_DEFS = [
  { url: "", changeFrequency: "weekly", priority: 1.0 },
  { url: "/getting-started", changeFrequency: "monthly", priority: 0.9 },
  { url: "/try/agari-score", changeFrequency: "monthly", priority: 0.8 },
  { url: "/try/mentsu-fu", changeFrequency: "monthly", priority: 0.7 },
  { url: LESSONS_PATH, changeFrequency: "weekly", priority: 0.9 },
  { url: PRACTICE_PATH, changeFrequency: "weekly", priority: 0.9 },
  { url: DOJO_PATH, changeFrequency: "monthly", priority: 0.8 },
  { url: REFERENCE_PATH, changeFrequency: "weekly", priority: 0.8 },
  // 和了形の点数計算。slug が練習レジストリ外のため PRACTICE_SITEMAP_PATHS で導出されない
  { url: AGARI_SCORE_PRACTICE_HREF, changeFrequency: "monthly", priority: 0.8 },
  {
    url: TENPAI_SCORE_PRACTICE_HREF,
    changeFrequency: "monthly",
    priority: 0.8,
  },
  { url: "/reference/score-table", changeFrequency: "monthly", priority: 0.7 },
  { url: REFERENCE_YAKU_PATH, changeFrequency: "monthly", priority: 0.7 },
  { url: GLOSSARY_PATH, changeFrequency: "monthly", priority: 0.7 },
  { url: "/reference/demo", changeFrequency: "monthly", priority: 0.5 },
  { url: ANNOUNCEMENTS_PATH, changeFrequency: "daily", priority: 0.5 },
  { url: LEADERBOARD_PATH, changeFrequency: "daily", priority: 0.4 },
  { url: "/terms", changeFrequency: "yearly", priority: 0.2 },
  { url: "/privacy", changeFrequency: "yearly", priority: 0.2 },
  { url: "/contact", changeFrequency: "yearly", priority: 0.3 },
  { url: PLAN_PAGE_HREF, changeFrequency: "monthly", priority: 0.6 },
  { url: "/tokushoho", changeFrequency: "yearly", priority: 0.2 },
  { url: "/company", changeFrequency: "yearly", priority: 0.2 },
] as const;

/**
 * レッスン（章）ページの sitemap 項目（`/lessons/<slug>` と最終更新日）
 *
 * `lastModified` は章の `publishedAt`。Google は sitemap の `changefreq` /
 * `priority` を無視し `lastmod` だけをクロールの手がかりにするため、実データが
 * ある章だけ付ける（静的ページに推測の日付は付けない）。
 */
export const LEARN_SITEMAP_ENTRIES: readonly {
  readonly path: string;
  readonly lastModified: string;
}[] = CURRICULUM.map((chapter) => ({
  path: chapterHref(chapter.slug),
  lastModified: chapter.publishedAt,
}));

/**
 * 手牌パターンの解説ページの sitemap 項目（`/lessons/patterns/<key>` と公開日）
 *
 * 章と同じく `lastModified` はレジストリの `publishedAt`（実データ）。
 */
export const TEHAI_PATTERN_GUIDE_SITEMAP_ENTRIES: readonly {
  readonly path: string;
  readonly lastModified: string;
}[] = TEHAI_PATTERN_GUIDES.map((guide) => ({
  path: tehaiPatternGuideHref(guide.key),
  lastModified: guide.publishedAt,
}));

/** レッスン（章）ページのパス一覧（`/lessons/<slug>`） */
const LEARN_SITEMAP_PATHS: readonly string[] = LEARN_SITEMAP_ENTRIES.map(
  (entry) => entry.path,
);

/** 練習説明ページのパス一覧（`/practice/<slug>`） */
export const PRACTICE_SITEMAP_PATHS: readonly string[] =
  PRACTICE_MENU_SLUGS.map((slug) => practiceHref(slug));

/**
 * 用語ページのパス一覧（`/reference/glossary/<slug>`）
 *
 * INDEXABLE_PATHS には入れない。INDEXABLE_PATHS は静的なページの集合で、
 * seo-coverage.test.ts はその各パスを page.tsx のテンプレートに完全一致で
 * 引き、ソースの canonical を検査する。動的セグメント（`[slug]`）で受ける
 * ページは、同テストがテンプレートの形（`/reference/glossary/[slug]`）への
 * 当てはまりだけを検査し、canonical は build の監査が HTML で確かめる。
 * 用語が辞書に揃っていることは `lib/glossary/glossary-i18n-integrity.test.ts`
 * が別途保証する。
 */
export const GLOSSARY_SITEMAP_PATHS: readonly string[] =
  GLOSSARY_TERM_SLUGS.map(glossaryTermHref);

/**
 * 段級位の詳細ページのパス一覧（`/dojo/ranks/<slug>`）
 *
 * 用語ページと同じ理由で INDEXABLE_PATHS には入れない（動的セグメントで
 * 受けるページ）。
 */
export const RANK_SITEMAP_PATHS: readonly string[] = RANK_SLUGS.map(rankHref);

/**
 * DB に依存しない indexable パスの全集合（トップは "/" に正規化済み）。
 * お知らせ詳細（DB 由来）は含まない。
 */
export const INDEXABLE_PATHS: readonly string[] = [
  ...STATIC_SITEMAP_ROUTE_DEFS.map((route) => route.url || "/"),
  ...LEARN_SITEMAP_PATHS,
  ...TEHAI_PATTERN_GUIDE_SITEMAP_ENTRIES.map((entry) => entry.path),
  ...PRACTICE_SITEMAP_PATHS,
];
