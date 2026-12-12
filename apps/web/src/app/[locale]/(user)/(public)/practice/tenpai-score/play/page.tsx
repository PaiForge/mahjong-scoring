import type { Metadata } from "next";
import { createFreePracticePlayMetadata } from "../../_lib/metadata";
import { TenpaiScoreBoard } from "../_components/tenpai-score-board";
import { prepareRouteLocale } from "@/i18n/route-locale";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/practice/tenpai-score/play">): Promise<Metadata> {
  const locale = await prepareRouteLocale(
    params,
    "/practice/tenpai-score/play",
  );
  return createFreePracticePlayMetadata("tenpaiScore", { locale });
}

/**
 * 聴牌形の点数計算 プレイ
 *
 * @description
 * 聴牌形の点数計算のプレイページ。エンドレス自由練習形式で、聴牌形（13 枚）から
 * 待ち牌を読み、待ちごとにツモ・ロンの点数を答える。
 * 回答する項目は見出しのボタンから解答中に切り替えられる（保存した設定に書く）。
 * マスの段階で切り替えると当てはめたマスは消え、答え合わせ中なら次の問題から効く。
 *
 * @flow
 * 1. 設定ページからクエリパラメータ（出題条件）を受け取り問題を生成。回答する
 *    項目はクエリではなく保存した設定から読む
 * 2. 聴牌形と条件が表示され、待ち牌をすべて選んで回答（正誤を表示）
 * 3. 「点数計算へ進む」で待ち × ツモ/ロン のマスが出る（リーチなら裏ドラも開く）。
 *    マスを選んで翻・符・点数（役なしの場合は「役なし」）を当てはめ、全マス
 *    埋まったら回答
 * 4. 答え合わせ（マスごとの正誤と内訳）→「次へ」で新しい問題を生成
 *    （自動次へ設定時は待ち・全マス正解で自動遷移）
 * 5. 任意のタイミングで設定画面に戻るか終了できる
 *    （どの段階でも、見出しのボタンから回答する項目を切り替えられる）
 */
export default async function TenpaiScorePlayPage({
  params,
}: PageProps<"/[locale]/practice/tenpai-score/play">) {
  await prepareRouteLocale(params, "/practice/tenpai-score/play");
  return <TenpaiScoreBoard />;
}
