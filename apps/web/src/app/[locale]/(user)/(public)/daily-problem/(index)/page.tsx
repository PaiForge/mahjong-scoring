/**
 * 本日の問題
 *
 * @description 全員に同じ和了形の点数計算 1 問を、1 日（JST）1 問出すページ。ここは四麻で、
 * 三麻は別の 1 問を `/daily-problem/sanma` で出す。中身は `DailyProblemView` が持つ。
 * チャレンジでもトレーニングでもなく、記録は「解いた」ことと正誤だけ。問題は
 * サーバーがその日の最初の閲覧で選んで固定し（`getDailyProblem`）、盤面
 * （`AgariProblemPayload`）と日付だけをクライアントの盤面へ渡す。問題
 * （`ScoreQuestion`）は閲覧者のルール設定で盤面が組み立てる — ルール設定は
 * 端末ローカルでサーバーは知らないため。回数制限を通さず、練習の問題の保存にも
 * 送らない（盤面の TSDoc）。
 *
 * @design 四麻と三麻は URL を分け、別々に 1 日 1 問・別々に記録する
 * 1 つの URL の中身を端末のモードで切り替えると、同じリンクを開いた人が別の問題を見る。
 * 三麻の切り替えはログイン済みだけの機能なので、未ログインの人が三麻の問題を開けなくも
 * なる。`?table=` で分けないのは、形式がこのページの全体（問題・解答の記録・見出し）を
 * 決めるもので、絞り込みではないため。
 *
 * @design 出題ページは誰でも解ける。記録はログイン済みだけ
 * 未ログインでも解いて答え合わせまでできる（記録の Action は何もしない）。
 * ホームのカードとアプリの画面はログイン済みだけに出す — ホームはログイン済みの
 * 画面で、アプリのゲストに出すには端末側の解答済みの保存が要り、初版の範囲を
 * 超えるため。解答中のルート（`isSessionRoute`）には含めない — お試しの
 * `/try/agari-score` と同じく、ナビゲーションを残したまま 1 問を解く画面。
 *
 * cookie を読む（ログイン中なら今日の解答を読む）動的ページ。日付で中身が変わる
 * ので両言語とも索引させない（公開状態 `published-noindex`、sitemap に載せない）。
 * 停止中（`DAILY_PROBLEM_DISABLED`）・候補が無い日は「準備中」と練習一覧への
 * リンクを出す。問題の読み取り（DB）の失敗はエラー境界に任せる。今日の解答の
 * 読み取りの失敗は「解答済み」の注記を省くだけにする（解くことには要らない）。
 *
 * @flow ホームのカード「解く」/「もう一度見る」→ 問題を見る → 翻・符・点数を回答
 * （または「わからない」で正解を開示）→ 答え合わせ → 「もっと解く」の和了形の
 * 点数計算（/practice/agari-score）か、ホームへ戻る
 */
import type { Metadata } from "next";

import { createNamespaceMetadata } from "@/app/_lib/metadata";
import { prepareRouteLocale } from "@/i18n/route-locale";

import { DailyProblemView } from "../_components/daily-problem-view";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/daily-problem">): Promise<Metadata> {
  const locale = await prepareRouteLocale(params, "/daily-problem");
  return {
    ...(await createNamespaceMetadata("dailyProblem", {
      title: "meta.title",
      description: "meta.description",
      locale,
    })),
    // 日付で中身が変わるので両言語とも索引させない
    robots: { index: false, follow: true },
  };
}

export default async function DailyProblemPage({
  params,
}: PageProps<"/[locale]/daily-problem">) {
  const locale = await prepareRouteLocale(params, "/daily-problem");
  return <DailyProblemView locale={locale} tableFormat="yonma" />;
}
