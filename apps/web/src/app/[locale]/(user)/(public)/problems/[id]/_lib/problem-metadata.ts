import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { createMetadata, robotsForPublication } from "@/app/_lib/metadata";
import type { PublishedProblem } from "@/lib/practice-problems/permalink";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";
import { problemHref } from "@mahjong-scoring/features/practice/problem-permalink";
import {
  problemSummaryOf,
  type ProblemSummary,
} from "@mahjong-scoring/features/practice/problem-summary";

import { getTileNames } from "./tile-names";

/**
 * 問題ページの robots（索引させるなら undefined）
 * 問題ページのrobots
 *
 * 本日の問題として出していない問題は、どの言語でも索引させない。出した問題は
 * 公開状態の表（`route-policy.ts`）に従う — 日本語は索引対象なので undefined、
 * 英語は `published-noindex` なので noindex になる。英語かどうかをここで分岐せず
 * 表から引くので、英語の公開状態を変えればここも追従する。
 */
function problemRobots(
  path: string,
  dailyDay: string | undefined,
  locale: SupportedLocale,
): Metadata["robots"] | undefined {
  return dailyDay === undefined
    ? { index: false, follow: true }
    : robotsForPublication(path, locale);
}

/** 盤面から読める条件だけで title と description を組む */
async function problemTexts(
  summary: ProblemSummary,
  locale: SupportedLocale,
): Promise<{ readonly title: string; readonly description: string }> {
  const [t, tiles] = await Promise.all([
    getTranslations("problem"),
    getTileNames(locale),
  ]);
  const seat = {
    bakaze: tiles.nameOf(summary.bakaze),
    jikaze: tiles.nameOf(summary.jikaze),
    riichi: summary.isRiichi ? "yes" : "no",
  };
  const hand = {
    closed: tiles.listOf(summary.closed),
    hasExposed: summary.exposed.length > 0 ? "yes" : "no",
    exposed: tiles.join(
      summary.exposed.map(({ type, hais }) =>
        t("conditions.values.meld", { type, hais: tiles.listOf(hais) }),
      ),
    ),
    doraMarkers: tiles.listOf(summary.doraMarkers),
  };
  if (summary.agari === undefined) {
    return {
      title: t("meta.titleTenpai", seat),
      description: t("meta.descriptionTenpai", { ...seat, ...hand }),
    };
  }
  const win = {
    ...seat,
    table: summary.sanma === undefined ? "yonma" : "sanma",
    nukiPeiCount: summary.sanma?.nukiPeiCount ?? 0,
    winType: summary.agari.isTsumo ? "tsumo" : "ron",
    agariHai: tiles.nameOf(summary.agari.hai),
  };
  return {
    title: t("meta.titleAgari", win),
    description: t("meta.descriptionAgari", { ...win, ...hand }),
  };
}

/**
 * 問題ページの metadata を組む
 * 問題ページのメタデータ
 *
 * 索引させるページ（日本語で、本日の問題として出した問題）だけが canonical と
 * hreflang を持つ。それ以外は `path` を渡さず、`noindex, follow` を付ける
 * （理由は `page.tsx` の TSDoc）。
 *
 * 文面は `problemSummaryOf` の結果だけから作る。正解・役・符・待ち・裏ドラ表示牌は
 * 検索結果や SNS のプレビューで解く前の人に見えるので入れない。
 *
 * @param publicId - 問題の公開 ID
 * @param problem - 公開 ID から引いた問題
 * @param locale - ページの言語
 */
export async function problemMetadata(
  publicId: string,
  { request, dailyDay }: PublishedProblem,
  locale: SupportedLocale,
): Promise<Metadata> {
  const path = problemHref(publicId);
  const texts = await problemTexts(problemSummaryOf(request), locale);
  const robots = problemRobots(path, dailyDay, locale);
  return robots === undefined
    ? createMetadata({ ...texts, path, locale })
    : { ...createMetadata({ ...texts, locale }), robots };
}
