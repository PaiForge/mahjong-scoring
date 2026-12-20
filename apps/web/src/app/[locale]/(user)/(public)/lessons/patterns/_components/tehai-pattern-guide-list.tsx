import { getTranslations } from "next-intl/server";

import { resolveNavTargetFor } from "@/app/[locale]/(user)/_components/_lib/locale-nav-target";
import {
  LinkRow,
  LinkRowList,
} from "@/app/[locale]/(user)/_components/link-row";
import { SectionTitle } from "@/app/[locale]/(user)/_components/section-title";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";
import {
  tehaiPatternGuideHref,
  TEHAI_PATTERN_GUIDES,
  TEHAI_PATTERN_GUIDES_ANCHOR,
} from "@mahjong-scoring/features/tehai-patterns/guides";

/**
 * `/lessons` の目次の末尾に置く、手牌パターンの解説ページの一覧
 * 手牌パターン解説一覧
 *
 * レッスンの順路（セクションと章の並び）の下に、別の見出しで並べる。順路の
 * 目次と同じ行（完了の印・「次はここから」を持つ `ChapterRow`）にしないのは、
 * 解説ページが順路に属さず、完了も進捗も持たないため。読みに行くだけの
 * 導線なので行リンクにする。
 *
 * 行の題はパターンの名前（答え合わせの注意書き・解説ページの h1 と同じ）。
 *
 * その言語で解説ページを出していないときは何も描かない（辞書
 * `tehaiPatternGuides` がその言語に無く、行き先も無い）。判定は言語の分岐では
 * なく公開状態なので、英語のページを公開すれば何も書き換えずに現れる。
 */
export async function TehaiPatternGuideList({
  locale,
}: {
  readonly locale: SupportedLocale;
}) {
  const guides = TEHAI_PATTERN_GUIDES.filter(
    (guide) =>
      !resolveNavTargetFor(tehaiPatternGuideHref(guide.key), locale)
        .crossLocale,
  );
  if (guides.length === 0) return undefined;
  const [t, tPatterns] = await Promise.all([
    getTranslations("tehaiPatternGuides"),
    getTranslations("tehaiPatterns"),
  ]);

  return (
    <section
      id={TEHAI_PATTERN_GUIDES_ANCHOR}
      className="scroll-mt-24 space-y-4"
    >
      <SectionTitle>{t("index.sectionTitle")}</SectionTitle>
      <p className="text-sm leading-relaxed text-surface-700">
        {t("index.sectionLead")}
      </p>
      <LinkRowList>
        {guides.map((guide) => (
          <LinkRow
            key={guide.key}
            href={
              resolveNavTargetFor(tehaiPatternGuideHref(guide.key), locale).href
            }
            // 例: tehaiPatterns.patterns.pinfu-kuzure.name
            title={tPatterns(`patterns.${guide.key}.name`, { yaku: "both" })}
            // 例: tehaiPatternGuides.pages.pinfu-kuzure.listDescription
            description={t(`pages.${guide.key}.listDescription`)}
          />
        ))}
      </LinkRowList>
    </section>
  );
}
