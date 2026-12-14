import { PRACTICE_SLUG } from "@mahjong-scoring/features/practice-menu-types";
import type { Metadata } from "next";
import { createPracticeMetadata } from "../_lib/metadata";
import { PracticeIntroContent } from "../_components/practice-intro-content";
import { YakuHowToPlay } from "./_components/yaku-how-to-play";
import { prepareRouteLocale } from "@/i18n/route-locale";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/practice/yaku">): Promise<Metadata> {
  const locale = await prepareRouteLocale(params, "/practice/yaku");
  return createPracticeMetadata(PRACTICE_SLUG.yaku, { locale });
}

/**
 * 役判定練習 説明
 *
 * @description
 * 役判定練習の説明ページ。役判定についての概要（問題方式デモ）を表示し、
 * 出題範囲（バリアント）の選択と練習開始、教本ページへのリンクを提供する。
 * 出題範囲（1翻の役 / 2翻以上の役 / すべて）はレジストリの `variants` で、
 * 共通の `VariantStartPanel` が選択させて play / training への `variant`
 * クエリに反映する。
 *
 * @flow
 * 1. ユーザーが練習一覧から役を選択して遷移
 * 2. 問題方式デモと出題範囲セレクタ、「開始」「トレーニング」ボタンが表示される
 * 3. 範囲を選んで「開始」を押すと play ページへ遷移（variant クエリ付き）
 */
export default async function YakuPage({
  params,
}: PageProps<"/[locale]/practice/yaku">) {
  await prepareRouteLocale(params, "/practice/yaku");
  return (
    <PracticeIntroContent
      namespace="yaku"
      slug={PRACTICE_SLUG.yaku}
      howToPlay={<YakuHowToPlay />}
    />
  );
}
