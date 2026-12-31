import type { MetadataRoute } from "next";

import { getPublishedAnnouncementSlugsForSitemap } from "@/lib/announcements/queries";
import { getIndexableProblemsForSitemap } from "@/lib/practice-problems/permalink";
import {
  GLOSSARY_SITEMAP_PATHS,
  LEARN_SITEMAP_ENTRIES,
  PRACTICE_SITEMAP_PATHS,
  RANK_SITEMAP_PATHS,
  STATIC_SITEMAP_ROUTE_DEFS,
  TEHAI_PATTERN_GUIDE_SITEMAP_ENTRIES,
} from "@/app/_lib/sitemap-routes";
import { SITE_URL } from "@/config";
import { problemHref } from "@mahjong-scoring/features/practice/problem-permalink";
import { announcementHref } from "@mahjong-scoring/features/routes";
import { absoluteUrlOf, localizedHref } from "@/i18n/public-path";
import { EN_PUBLISHED_PATHS, getPublication } from "@/i18n/route-policy";
import { getIndexableAlternates } from "@/i18n/seo-alternates";

/**
 * `/sitemap.xml` の生成
 * サイトマップ生成
 *
 * 日本語の掲載 URL・lastmod・changefreq・priority・並び順は英語の導入前と同じ
 * （`sitemap-routes.ts` と DB のお知らせから組み、末尾に DB の問題を足す）。英語は、英語で
 * `published-indexable` のページだけを日本語の項目の後ろに足す。未公開・
 * noindex・404 の英語 URL は載せない。
 *
 * 各 URL の hreflang（`alternates.languages`、出力は `<xhtml:link>`）は HTML の
 * `<link rel="alternate">` と同じ `getIndexableAlternates()` から組む。sitemap と
 * HTML で別々に組むと、片方だけが 404 や noindex の相手を挙げる食い違いが
 * 起きるため。日本語だけで索引させるページは HTML と同じく `ja` と `x-default`
 * を持つ。hreflang の URL は本番の origin の絶対 URL（`loc` は `SITE_URL`）で、
 * これも HTML（canonical は `SITE_URL`、hreflang は本番）と同じ。
 *
 * lastmod は実データ（章の公開日・お知らせの公開日時）がある項目だけに付け、
 * ビルド時刻で埋めない（Google は lastmod だけをクロールの手がかりにし、
 * 毎回変わる日付は信用されなくなる）。英語の項目は日本語の同じページの
 * lastmod・changefreq・priority を引き継ぐ（同じ内容の訳なので）。
 *
 * 問題ページ（`/problems/<公開 ID>`）は、本日の問題として出した問題（非公開に
 * していない日の分）だけを載せ、lastmod は出した日にする。生成した問題は事実上
 * 無限にあって互いによく似ているので、全部は索引させない。ここに載せる集合と、
 * ページが canonical を付けて索引させる集合は同じ条件（`permalink.ts`）で決まる。
 */

/**
 * sitemap の再検証の間隔（秒）
 *
 * 本日の問題は四麻と三麻で 1 日 1 件ずつ増え、日単位で非公開にもなる。指定しないと
 * `/sitemap.xml` はビルド時の内容のまま次のデプロイまで変わらず、新しい問題が載らない
 * うえ、非公開にして noindex になった URL を載せ続ける。問題ページの再検証と同じ
 * 1 時間に揃える。
 */
export const revalidate = 3600;

/** sitemap の 1 項目を組む材料（パスはロケール非依存の日本語のパス） */
interface SitemapSource {
  readonly path: string;
  readonly lastModified?: string | Date;
  readonly changeFrequency: NonNullable<
    MetadataRoute.Sitemap[number]["changeFrequency"]
  >;
  readonly priority: number;
}

const STATIC_SOURCES: readonly SitemapSource[] = STATIC_SITEMAP_ROUTE_DEFS.map(
  ({ url, changeFrequency, priority }) => ({
    path: url || "/",
    changeFrequency,
    priority,
  }),
);

const LEARN_SOURCES: readonly SitemapSource[] = LEARN_SITEMAP_ENTRIES.map(
  ({ path, lastModified }) => ({
    path,
    lastModified,
    changeFrequency: "monthly",
    priority: 0.8,
  }),
);

/** 手牌パターンの解説ページ（章と同じ読み物なので、章と同じ重み） */
const TEHAI_PATTERN_GUIDE_SOURCES: readonly SitemapSource[] =
  TEHAI_PATTERN_GUIDE_SITEMAP_ENTRIES.map(({ path, lastModified }) => ({
    path,
    lastModified,
    changeFrequency: "monthly",
    priority: 0.8,
  }));

const PRACTICE_SOURCES: readonly SitemapSource[] = PRACTICE_SITEMAP_PATHS.map(
  (path) => ({ path, changeFrequency: "monthly", priority: 0.8 }),
);

const GLOSSARY_SOURCES: readonly SitemapSource[] = GLOSSARY_SITEMAP_PATHS.map(
  (path) => ({ path, changeFrequency: "monthly", priority: 0.5 }),
);

const RANK_SOURCES: readonly SitemapSource[] = RANK_SITEMAP_PATHS.map(
  (path) => ({ path, changeFrequency: "monthly", priority: 0.5 }),
);

/** 英語の項目に、日本語の同じページが無いときの既定（いまは使われない） */
const EN_FALLBACK = {
  changeFrequency: "monthly",
  priority: 0.5,
} as const;

/**
 * 1 項目を組む（hreflang が無いページは `alternates` を付けない）
 *
 * @param source - 項目の材料
 * @param loc - 掲載する URL
 */
function toEntry(
  source: SitemapSource,
  loc: string,
): MetadataRoute.Sitemap[number] {
  const languages = getIndexableAlternates(source.path);
  return {
    url: loc,
    ...(source.lastModified === undefined
      ? {}
      : { lastModified: source.lastModified }),
    changeFrequency: source.changeFrequency,
    priority: source.priority,
    ...(Object.keys(languages).length === 0
      ? {}
      : { alternates: { languages: { ...languages } } }),
  };
}

/**
 * 日本語の項目の材料から、英語で索引させるページの項目を組む
 *
 * 英語の公開は許可リスト（`route-policy.ts`）なので有限に列挙できる。
 * 日本語の同じページの項目があれば changefreq・priority・lastmod を引き継ぐ。
 *
 * @param japanese - 日本語の項目の材料
 */
function buildEnglishSources(
  japanese: readonly SitemapSource[],
): SitemapSource[] {
  return EN_PUBLISHED_PATHS.filter(
    (path) => getPublication(path, "en") === "published-indexable",
  ).map(
    (path) =>
      japanese.find((source) => source.path === path) ?? {
        path,
        ...EN_FALLBACK,
      },
  );
}

/** `/sitemap.xml` を生成する（Next.js の `MetadataRoute.Sitemap` 規約） */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [announcementSlugs, problems] = await Promise.all([
    getPublishedAnnouncementSlugsForSitemap(),
    getIndexableProblemsForSitemap(),
  ]);

  const announcementSources: readonly SitemapSource[] = announcementSlugs.map(
    ({ slug, publishedAt }) => ({
      path: announcementHref(slug),
      lastModified: publishedAt ?? undefined,
      changeFrequency: "monthly",
      priority: 0.4,
    }),
  );

  const problemSources: readonly SitemapSource[] = problems.map(
    ({ publicId, day }) => ({
      path: problemHref(publicId),
      lastModified: day,
      changeFrequency: "yearly",
      priority: 0.3,
    }),
  );

  const japanese: readonly SitemapSource[] = [
    ...STATIC_SOURCES,
    ...LEARN_SOURCES,
    ...TEHAI_PATTERN_GUIDE_SOURCES,
    ...PRACTICE_SOURCES,
    ...GLOSSARY_SOURCES,
    ...RANK_SOURCES,
    ...announcementSources,
    ...problemSources,
  ];

  return [
    ...japanese.map((source) =>
      toEntry(source, absoluteUrlOf(SITE_URL, source.path)),
    ),
    ...buildEnglishSources(japanese).map((source) =>
      toEntry(
        source,
        absoluteUrlOf(SITE_URL, localizedHref(source.path, "en")),
      ),
    ),
  ];
}
