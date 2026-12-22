import { getTranslations } from "next-intl/server";

import { SectionTitle } from "@/app/[locale]/(user)/_components/section-title";
import {
  PracticeLinkButton,
  PracticeLinkButtonSkeleton,
} from "@/app/[locale]/(user)/_components/practice-link-button";
import { NativeAdCard } from "@/app/[locale]/(user)/(public)/_components/native-ad-card";
import { CatalogPracticeCard } from "@/app/[locale]/(user)/(public)/practice/_components/catalog-practice-card";
import { getNativeAdCreative } from "@/lib/ads/creatives";
import { resolveNavTargetFor } from "@/app/[locale]/(user)/_components/_lib/locale-nav-target";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";
import {
  AGARI_SCORE_PRACTICE_HREF,
  practiceHref,
} from "@mahjong-scoring/features/routes";
import { lessonProblemCondition } from "@mahjong-scoring/features/practice/score/lesson-practices";
import {
  getChapterBySlug,
  type CurriculumChapterSlug,
} from "@mahjong-scoring/features/curriculum/registry";
import { relatedPracticeLinks } from "@mahjong-scoring/features/lessons/registry";

import { FREE_PRACTICE_LINKS } from "../_lib/free-practice-links";
import { ExamCtaCard } from "./exam-cta-card";
import { LessonPracticeEntry } from "./lesson-practice-entry";
import { RelatedPracticeCardSlot } from "./related-practice-card-slot";

interface ChapterRelatedLinksProps {
  readonly slug: CurriculumChapterSlug;
  /** ページの言語。行き先がこの言語で出ている導線だけを出す */
  readonly locale: SupportedLocale;
}

/**
 * レッスンの本文の後に出す、練習・昇級試験への導線と広告
 * レッスン関連リンク
 *
 * Server Component。確認問題を持つレッスンでは完了画面の末尾（と完了済みの
 * 人が開いた本文の下）に、持たないレッスンでは完了ボタンの下に出す。
 * 「本文 → 確認問題 → 練習・試験」の順で、確認問題より前に押して始める
 * ボタンを置かない。上から次の順に並べる。
 *
 * - 関連する練習 — 確認問題は練習のチュートリアルにあたるので、終えた
 *   直後に同じ形の問題を解く練習へ送る。練習一覧と同じカードで、一覧で
 *   見る練習と同じものだと分かるようにする。送り先は確認問題を持つレッスン
 *   ならレジストリの `practiceLinks`（範囲が先へはみ出す練習も指す）、持たない
 *   レッスンなら章の `practiceLinks`。カードの並びの末尾に、練習一覧と
 *   同じカードの形のネイティブ広告（掲載中の広告があるときだけ）を置く。
 *   完了画面の次の一歩と同じ練習のカードは出さない（`RelatedPracticeCardSlot`）。
 *   カタログ外の練習（和了形の点数計算の絞り込み。`FREE_PRACTICE_LINKS`）はカードに
 *   できないので、並びの下にボタンで添える。保存問題の条件を持つ章
 *   （`LESSON_PROBLEM_CONDITIONS`）は、その位置にページを離れずに解く入口
 *   （{@link LessonPracticeEntry}）を置き、候補が無い・取得できないときだけこのボタンに戻す
 * - 昇級試験 — 試験を持つ章（CURRICULUM の `examSlug`）のみ。練習で腕試し →
 *   昇級試験、の順
 *
 * 練習も試験も無い章（「はじめに」のセクション）では何も出さない。
 *
 * @design 行き先がその言語で出ている導線だけを出す
 * 練習カード・自由練習のボタン・昇級試験の CTA は、行き先がページの言語で
 * 公開しているとき（`resolveNavTargetFor` が言語をまたがない先を返すとき）だけ
 * 出す。日本語では従来どおりすべて出す（`resolveNavTargetFor` は日本語の href を
 * そのまま返す）。
 * 判定は言語の分岐ではなく公開状態なので、英語の練習・試験を公開すれば
 * 何も書き換えずに現れる。英語の章で日本語の練習へ「始める」ボタンを
 * 並べると、押した先が日本語の画面になる（読むだけのリンクと違い、始める面を
 * 日本語へ送る意味が無い）。すべての導線が出ない言語では節ごと出さず、
 * 練習の並びの広告も出さない。
 */
export async function ChapterRelatedLinks({
  slug,
  locale,
}: ChapterRelatedLinksProps) {
  const chapter = getChapterBySlug(slug);
  /** その言語で出している行き先なら、その言語の href（出していなければ undefined） */
  const publishedHref = (href: string) => {
    const target = resolveNavTargetFor(href, locale);
    return target.crossLocale ? undefined : target.href;
  };
  const practiceLinks = relatedPracticeLinks(slug).filter(
    (link) =>
      publishedHref(practiceHref(link.slug, link.variant)) !== undefined,
  );
  const freePracticeLink = FREE_PRACTICE_LINKS[slug];
  const freePracticeHref =
    freePracticeLink && publishedHref(freePracticeLink.href);
  const freePractice =
    freePracticeLink && freePracticeHref
      ? { ...freePracticeLink, href: freePracticeHref }
      : undefined;
  const examSlug =
    chapter?.examSlug !== undefined &&
    publishedHref(practiceHref(chapter.examSlug)) !== undefined
      ? chapter.examSlug
      : undefined;
  // その場で解く練習（保存問題から引く）。行き先の和了形の点数計算をこの言語で出して
  // いるときだけ置く（出題と答え合わせがその画面の部品なので、公開状態を揃える）
  const inPlacePractice =
    lessonProblemCondition(slug) !== undefined &&
    publishedHref(AGARI_SCORE_PRACTICE_HREF) !== undefined;
  const hasPractice =
    practiceLinks.length > 0 || freePractice !== undefined || inPlacePractice;
  if (!hasPractice && examSlug === undefined) return undefined;

  const [t, tAll, practiceAd] = await Promise.all([
    getTranslations("lessons.related"),
    getTranslations(),
    hasPractice
      ? getNativeAdCreative("lesson-practices-native-ad", locale)
      : undefined,
  ]);

  const freePracticeButton = freePractice && (
    <PracticeLinkButton
      href={freePractice.href}
      label={tAll(freePractice.labelKey)}
    />
  );

  return (
    <>
      {hasPractice && (
        <section className="space-y-4">
          <SectionTitle>{t("practiceTitle")}</SectionTitle>
          {practiceLinks.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              {practiceLinks.map((link) => (
                <RelatedPracticeCardSlot
                  key={`${link.slug}:${link.variant ?? ""}`}
                  link={link}
                >
                  <CatalogPracticeCard
                    slug={link.slug}
                    variant={link.variant}
                  />
                </RelatedPracticeCardSlot>
              ))}
              {practiceAd && <NativeAdCard creative={practiceAd} />}
            </div>
          )}
          {inPlacePractice ? (
            <LessonPracticeEntry
              slug={slug}
              fallback={freePracticeButton}
              pending={freePractice && <PracticeLinkButtonSkeleton />}
            />
          ) : (
            freePracticeButton
          )}
        </section>
      )}

      {examSlug && <ExamCtaCard slug={examSlug} locale={locale} />}
    </>
  );
}
