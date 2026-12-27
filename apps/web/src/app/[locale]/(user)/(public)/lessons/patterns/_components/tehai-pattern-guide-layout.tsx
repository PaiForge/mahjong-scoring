import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";

import { resolveNavTargetFor } from "@/app/[locale]/(user)/_components/_lib/locale-nav-target";
import { ContentContainer } from "@/app/[locale]/(user)/_components/content-container";
import { GlossaryTermModalProvider } from "@/app/[locale]/(user)/_components/glossary/glossary-term-modal-provider";
import { JsonLd } from "@/app/[locale]/(user)/_components/json-ld";
import {
  LinkRow,
  LinkRowList,
} from "@/app/[locale]/(user)/_components/link-row";
import { PageTitle } from "@/app/[locale]/(user)/_components/page-title";
import { SectionTitle } from "@/app/[locale]/(user)/_components/section-title";
import { collectTermSlugsInNamespace } from "@/lib/glossary/message-terms";
import { resolveTermPreviews } from "@/lib/glossary/queries";
import { localizedHref } from "@/i18n/public-path";
import { buildSignInHref } from "@/lib/redirect";
import { formatPublishedDate } from "@mahjong-scoring/features/curriculum/published-date";
import {
  getChapterBySlug,
  type CurriculumChapterSlug,
} from "@mahjong-scoring/features/curriculum/registry";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";
import { chapterHref, LESSONS_PATH } from "@mahjong-scoring/features/routes";
import {
  tehaiPatternGuideHref,
  tehaiPatternGuideOf,
  type TehaiPatternGuideKey,
} from "@mahjong-scoring/features/tehai-patterns/guides";

import { buildArticleSchema } from "../../_lib/json-ld";
import { TehaiPatternGuideMembersPart } from "./tehai-pattern-guide-members-part";

/** 登録ページ（ロケール非依存の href） */
const SIGN_UP_PATH = "/sign-up";

interface TehaiPatternGuideLayoutProps {
  /** 解説するパターン。h1・パンくず・JSON-LD・公開日をここから引く */
  readonly patternKey: TehaiPatternGuideKey;
  /** ページの言語（`prepareRouteLocale` の戻り値） */
  readonly locale: SupportedLocale;
  /** あわせて読むレッスン（本文の下に行リンクで並べる） */
  readonly relatedLessons: readonly CurriculumChapterSlug[];
  /**
   * 会員だけの後半の、本文を埋め草にした姿。未ログインの人の HTML に載るので、
   * 本文を入れない
   */
  readonly membersPreview: ReactNode;
  /** 解説の本文のうち、誰でも読める前半 */
  readonly children: ReactNode;
}

/**
 * 手牌パターンの解説ページの共通レイアウト
 * 手牌パターン解説レイアウト
 *
 * 「h1 → 本文（前半 → 会員だけの後半）→ あわせて読む → 公開日」を 1 ページで通す。レッスンの
 * レイアウト（`LearnPageLayout`）を使わないのは、解説ページが順路に属さず、
 * 確認問題・完了・前後のレッスンへのリンクを持たないため。
 *
 * - h1 は答え合わせの注意書きと同じ名前（`tehaiPatterns.patterns.<key>.name`）。
 *   注意書きのリンクを押して来た人が、同じ名前のページに着いたと分かるようにする。
 *   検索向けの title は別に持つ（`createTehaiPatternGuideMetadata`）
 * - 本文は用語のモーダルごと包む。載せる用語は解説の辞書（`tehaiPatternGuides`）が
 *   参照する語
 * - あわせて読むのは行リンク（読みに行くだけの導線。ボタンにしない）
 * - cookie を読まない（静的生成）。会員だけの後半はクライアントが後から取る
 *   （`renderTehaiPatternGuideMembersPart`）
 */
export async function TehaiPatternGuideLayout({
  patternKey,
  locale,
  relatedLessons,
  membersPreview,
  children,
}: TehaiPatternGuideLayoutProps) {
  const [tAll, tLessons, tPatterns, tGuides, tGlossary, tCompany, terms] =
    await Promise.all([
      getTranslations(),
      getTranslations("learnCurriculum.index"),
      getTranslations("tehaiPatterns"),
      getTranslations("tehaiPatternGuides"),
      getTranslations("glossary"),
      getTranslations("company"),
      resolveTermPreviews(collectTermSlugsInNamespace("tehaiPatternGuides")),
    ]);
  // 例: tehaiPatterns.patterns.pinfu-kuzure.name
  const name = tPatterns(`patterns.${patternKey}.name`, { yaku: "both" });
  const { publishedAt } = tehaiPatternGuideOf(patternKey);
  const lessons = relatedLessons.flatMap((slug) => {
    const chapter = getChapterBySlug(slug);
    return chapter === undefined ? [] : [chapter];
  });

  return (
    <ContentContainer
      breadcrumb={[
        { label: tLessons("pageTitle"), href: LESSONS_PATH },
        { label: name },
      ]}
    >
      <JsonLd
        data={buildArticleSchema({
          path: tehaiPatternGuideHref(patternKey),
          headline: name,
          // 例: tehaiPatternGuides.pages.pinfu-kuzure.metaDescription
          description: tGuides(`pages.${patternKey}.metaDescription`),
          publishedAt,
          operatorName: tCompany("name.value"),
          locale,
        })}
      />
      <PageTitle>{name}</PageTitle>

      <div className="space-y-10">
        <GlossaryTermModalProvider
          terms={terms}
          viewDetailsLabel={tGlossary("viewDetails")}
          turnOffLabel={tGlossary("turnOffTermLinks")}
          closeLabel={tGlossary("closeLabel")}
        >
          <div className="space-y-10">
            {children}
            <TehaiPatternGuideMembersPart
              patternKey={patternKey}
              preview={membersPreview}
              labels={{
                title: tGuides("common.membersOnly.title"),
                // 例: tehaiPatternGuides.pages.pinfu-kuzure.membersOnlyDescription
                description: tGuides(
                  `pages.${patternKey}.membersOnlyDescription`,
                ),
                cta: tGuides("common.membersOnly.cta"),
                signIn: tGuides("common.membersOnly.signIn"),
                loadFailed: tGuides("common.membersOnly.loadFailed"),
                retry: tGuides("common.membersOnly.retry"),
              }}
              signUpTarget={resolveNavTargetFor(SIGN_UP_PATH, locale)}
              signInTarget={resolveNavTargetFor(
                buildSignInHref(
                  localizedHref(tehaiPatternGuideHref(patternKey), locale),
                ),
                locale,
              )}
            />
          </div>
        </GlossaryTermModalProvider>

        {lessons.length > 0 && (
          <section className="space-y-4">
            <SectionTitle>{tGuides("common.relatedTitle")}</SectionTitle>
            <LinkRowList>
              {lessons.map((chapter) => (
                <LinkRow
                  key={chapter.slug}
                  href={chapterHref(chapter.slug)}
                  // 例: learnCurriculum.chapters.pinfuScore.title
                  title={tAll(`${chapter.i18nKey}.title`)}
                  description={tAll(`${chapter.i18nKey}.description`)}
                />
              ))}
            </LinkRowList>
          </section>
        )}

        <p className="text-xs text-surface-500">
          {tGuides("common.publishedOn", {
            date: formatPublishedDate(publishedAt, locale),
          })}
        </p>
      </div>
    </ContentContainer>
  );
}
