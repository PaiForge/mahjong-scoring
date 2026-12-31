/**
 * 三麻の本日の問題
 *
 * @description 三麻の和了形の点数計算を、全員に同じ 1 問、1 日（JST）1 問出すページ。
 * 四麻の本日の問題（`/daily-problem`）とは別の問題で、解答の記録も別に残る。中身・
 * 記録・索引させない理由は四麻のページと同じ（`(index)/page.tsx`）。
 *
 * 採点は開いた人の三麻のルール（天鳳 / 雀魂。保存していなければ天鳳）で行う。出す盤面は
 * どちらのルールでも正解が同じものに絞ってある（`isDailyProblemEligible`）。
 *
 * @design 三麻の問題が貯まるまでは「準備中」になる
 * 出す問題は、三麻の練習で前の日までに保存された盤面から選ぶ。
 *
 * @flow 三麻のホームのカード「解く」/「もう一度解く」、または URL を直接開く → 四麻と同じ
 */
import type { Metadata } from "next";

import { createNamespaceMetadata } from "@/app/_lib/metadata";
import { prepareRouteLocale } from "@/i18n/route-locale";

import { DailyProblemView } from "../_components/daily-problem-view";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/daily-problem/sanma">): Promise<Metadata> {
  const locale = await prepareRouteLocale(params, "/daily-problem/sanma");
  return {
    ...(await createNamespaceMetadata("dailyProblem", {
      title: "sanma.meta.title",
      description: "sanma.meta.description",
      locale,
    })),
    // 日付で中身が変わるので両言語とも索引させない
    robots: { index: false, follow: true },
  };
}

export default async function SanmaDailyProblemPage({
  params,
}: PageProps<"/[locale]/daily-problem/sanma">) {
  const locale = await prepareRouteLocale(params, "/daily-problem/sanma");
  return <DailyProblemView locale={locale} tableFormat="sanma" />;
}
