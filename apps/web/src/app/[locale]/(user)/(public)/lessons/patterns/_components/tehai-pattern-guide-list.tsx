import { getTranslations } from "next-intl/server";
import Link from "next/link";

import { resolveNavTargetFor } from "@/app/[locale]/(user)/_components/_lib/locale-nav-target";
import { ROW_LINK_TITLE_CLASSES } from "@/app/_components/_lib/link-classes";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";
import {
  tehaiPatternGuideHref,
  TEHAI_PATTERN_GUIDES,
  TEHAI_PATTERN_GUIDES_ANCHOR,
} from "@mahjong-scoring/features/tehai-patterns/guides";

import { TocSectionFrame } from "../../_components/toc-section-frame";
import {
  CHAPTER_ROW_BOX_CLASS,
  ROW_SURFACE_CLASSES,
  STRETCHED_LINK_CLASSES,
} from "../../_lib/toc-layout";

/**
 * `/lessons` の目次の末尾に置く、手牌パターンの解説ページの一覧
 * 手牌パターン解説一覧
 *
 * 章のセクションの並びの最後に、同じ見た目のセクション（`TocSectionFrame`）として
 * 置く。目次の外に別の形で付け足すと、そこだけ浮いて見える。解説は順路に属さず
 * 完了も進捗も持たないので、行は `ChapterRow` ではなく題と説明文だけにする
 * （完了の印・「次はここから」は出ない）。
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
    <TocSectionFrame
      id={TEHAI_PATTERN_GUIDES_ANCHOR}
      title={t("index.sectionTitle")}
      bulletColorClass={BULLET_COLOR_CLASS}
      headingLevel={2}
    >
      {guides.map((guide) => (
        <li
          key={guide.key}
          className={`${CHAPTER_ROW_BOX_CLASS} grid gap-y-2 ${ROW_SURFACE_CLASSES}`}
        >
          <Link
            href={
              resolveNavTargetFor(tehaiPatternGuideHref(guide.key), locale).href
            }
            className={`text-sm font-bold ${ROW_LINK_TITLE_CLASSES} ${STRETCHED_LINK_CLASSES}`}
          >
            {/* 例: tehaiPatterns.patterns.pinfu-kuzure.name */}
            {tPatterns(`patterns.${guide.key}.name`, { yaku: "both" })}
          </Link>
          <p className="text-xs text-surface-400">
            {/* 例: tehaiPatternGuides.pages.pinfu-kuzure.listDescription */}
            {t(`pages.${guide.key}.listDescription`)}
          </p>
        </li>
      ))}
    </TocSectionFrame>
  );
}

/** 見出しの丸の色。章のセクション（`SECTION_CATEGORY_COLOR_CLASS`）に無い色にする */
const BULLET_COLOR_CLASS = "bg-teal-500";
