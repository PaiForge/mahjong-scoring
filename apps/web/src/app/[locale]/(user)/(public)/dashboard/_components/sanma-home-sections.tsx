import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";
import { practiceDisplayTitle } from "@mahjong-scoring/features/practice/practice-variant-label";
import { listedPracticeMenusFor } from "@mahjong-scoring/features/practice/table-formats";
import { PRACTICE_PATH, practiceHref } from "@mahjong-scoring/features/routes";

import { AgariScorePracticeBanner } from "@/app/[locale]/(user)/(public)/practice/_components/practical-practice-banners";
import { resolveNavTargetFor } from "@/app/[locale]/(user)/_components/_lib/locale-nav-target";
import {
  LinkRow,
  LinkRowList,
} from "@/app/[locale]/(user)/_components/link-row";
import { SectionTitle } from "@/app/[locale]/(user)/_components/section-title";
import { TEXT_LINK_CLASSES } from "@/app/_components/_lib/link-classes";

import { SanmaDifferences } from "./sanma-differences";

/**
 * 三麻のモードのホームの中身
 * 三麻のホーム
 *
 * 「おすすめの練習」（和了形の点数計算）→「三麻の練習」→「四麻と違うところ」。
 *
 * 四麻のホームの「次にやること」（段級位の行程）・「本日の問題」・「レッスンの続き」は
 * 出さない。どれも四麻の問題か四麻の記録で決まるもので、三麻に切り替えた人の
 * 「今すること」にはならない。
 *
 * 三麻に対応した基礎練習が 1 つも無いあいだは「三麻の練習」を節ごと出さない。
 */
export async function SanmaHomeSections({
  locale,
}: {
  /** ページの言語（行き先をこの言語で張る） */
  readonly locale: SupportedLocale;
}) {
  const [t, tPractice, tAll] = await Promise.all([
    getTranslations("dashboard"),
    getTranslations("practice"),
    getTranslations(),
  ]);
  const hrefFor = (path: string) => resolveNavTargetFor(path, locale).href;
  const menus = listedPracticeMenusFor("sanma");

  return (
    <>
      <section className="space-y-4">
        <SectionTitle>{t("recommendedPracticeTitle")}</SectionTitle>
        <AgariScorePracticeBanner tableFormat="sanma" />
      </section>

      {menus.length > 0 && (
        <section className="space-y-4">
          <SectionTitle>{t("sanma.practicesTitle")}</SectionTitle>
          <LinkRowList>
            {menus.map(({ slug, category }) => (
              <LinkRow
                key={slug}
                href={hrefFor(practiceHref(slug))}
                title={practiceDisplayTitle(tAll, slug, undefined)}
                trailing={
                  <span className="text-xs text-surface-500">
                    {/* 完成形のキーの例: practice.categories.fu.short */}
                    {tPractice(`categories.${category}.short`)}
                  </span>
                }
              />
            ))}
          </LinkRowList>
          <Link
            href={hrefFor(PRACTICE_PATH)}
            className={`inline-block text-sm font-medium ${TEXT_LINK_CLASSES}`}
          >
            {t("sanma.allPractices")}
          </Link>
        </section>
      )}

      <section className="space-y-4">
        <SectionTitle>{t("sanma.differencesTitle")}</SectionTitle>
        <SanmaDifferences label={t("sanma.differencesSummary")} />
      </section>
    </>
  );
}
