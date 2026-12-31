/**
 * 問題ページ
 *
 * @description 保存した問題 1 問を、短い公開 URL（`/problems/<公開 ID>`）で開いて
 * 解くページ。和了形・聴牌形のどちらも同じ形の URL で、種別は問題の行が持つ。
 * サーバーが公開 ID から盤面を引き（`findProblemByPublicId`）、種別の練習の盤面へ
 * 「固定の問題」として渡す。盤面の下に、条件を文字で書いた節と関連ページへの
 * リンクを置く（`ProblemConditions`）。
 *
 * @flow 共有された URL・検索結果 → 盤面で回答（または「わからない」で正解を開示）→
 * 答え合わせ → 「次の問題へ」で同じ練習の play（/practice/agari-score/play か
 * /practice/tenpai-score/play。三麻の問題からは三麻の play）へ。下のリンクから練習の説明ページ・点数表へ
 *
 * @design このページが 200 で盤面を出す。既存の play へ転送しない
 * 転送すると URL ごとのメタデータ（title・description）を返せない。転送先は noindex の
 * 長い URL なので、外部からのリンクの評価も受け取れず、OGP 画像も後から足せない。
 *
 * @design 既存の盤面に「固定の問題」を渡して描く
 * 1 問専用の盤面を新しく作る案は採らなかった。聴牌形はストアが段階（待ち → 点数）を
 * 持つので作り直しが大きく、両方の盤面を二重に保つことになる。固定の問題では:
 * - 出題の許可（無料枠）を取らない。共有や検索で初めて来た人が、その日の枠
 *   （未ログインは各練習 1 問）を使い切っていても解けるようにするため。抜け道は
 *   小さい。開けるのは保存済みの行だけで ID は列挙できず、続きは通常の枠を通る。
 *   本日の問題も枠を通さない
 * - 「次の問題へ」はその場で出題せず、同じ練習の play へ移る。URL は常にその 1 問を
 *   指すので、同じ URL のままランダムな問題に差し替えない
 *
 * @design 正解は開いた人のルール設定で決める
 * ルール設定は端末ローカルで、サーバーも問題の行も持たない。発行した人と正解が
 * 違いうることは受け入れる。開いた人のルールで組み立てられない盤面は、盤面が
 * 「出題できない」表示（`GenerationFailedNotice`）を出す。ランダムな問題に
 * 差し替えない。
 *
 * @design 三麻の問題も同じ形の URL にし、形式は問題の行が持つ
 * 1 問につき URL は 1 つ。四麻か三麻かはパスにもクエリにも書かず、開いた人のモード
 * （ホームの切り替え）でも変えない。切り替えは会員だけの機能だが、このページは
 * 未ログインの人とクローラーにも 200 で同じ問題を出す。`?table=` で中身が変わる形に
 * すると同じ問題に URL が 2 つでき、canonical が 1 つに定まらない。三麻であることは
 * title・description・条件の文に書いて伝える。天鳳と雀魂のどちらで採点するかも URL に
 * 書かない。四麻のルール設定と同じく、開いた人の端末のルール（未設定なら天鳳）で決める。
 *
 * @design 索引させるのは「本日の問題として出した問題」だけ
 * 生成した問題は事実上無限にあり、互いによく似ている。全部を索引させると薄い・
 * 重複したページが大量に載り、サイト全体の評価を下げる。本日の問題は四麻と三麻で
 * 1 日 1 件ずつ増え、適格判定を通り、管理画面で日単位に非公開にできるので、その分だけを索引させ、
 * canonical・hreflang を付けて sitemap に載せる（lastmod は出した日）。それ以外の
 * 問題と、非公開にした日の問題は `noindex, follow`。採らなかった案: すべて索引させる
 * （上の理由）、すべて noindex（検索の受け皿が 1 つも無くなる）。`/daily-problem` と
 * `/daily-problem/sanma` 自体は日付で中身が変わるので noindex のまま。英語は索引させない（理由は
 * `translated-publications.ts`）。
 *
 * @design 構造化データ（Quiz 等）は付けない
 * 正解の文字列を HTML に載せる必要があり、「title・description・条件に正解・役・符・
 * 待ち・裏ドラ表示牌を入れない」という決まりと両立しない。
 *
 * @design 開けない ID は `notFound()`。要求時に生成して 1 時間ごとに再検証する
 * 存在しない ID・形の違う ID・現行の保存形式の検証を通らなくなった行は、どれも
 * `notFound()` にする。任意の文字列から無限に URL を作れるので、200 で「見つからない」を
 * 返す形（ソフト 404）を避け、HTTP 404 を返す。そのために loading.tsx を置かず
 * （祖先にあるとヘッダが先に確定して 200 になる）、`generateStaticParams` が空配列を
 * 返す静的ルートにする。ビルド時には 1 件も作らず、最初の要求で生成して使い回す。
 * cookie を読まないので要求ごとの描画は要らない。`dynamicParams = false` は付けない
 * （列挙していない ID がすべて 404 になる）。
 * `next build` + `next start` での実測（2026-12）: 存在しない ID・形の違う ID は 404、
 * 存在する ID は 200 で、route table では ●（静的）。
 * 再検証は 1 時間なので、索引の可否（本日の問題になった・非公開にした）は最長 1 時間で
 * 反映される。DB の読み取りの失敗は投げる（「問題が無い」の 404 として残さない）。
 */
import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { ContentContainer } from "@/app/[locale]/(user)/_components/content-container";
import { AgariScoreBoard } from "@/app/[locale]/(user)/(public)/practice/agari-score/_components/agari-score-board";
import { TenpaiScoreBoard } from "@/app/[locale]/(user)/(public)/practice/tenpai-score/_components/tenpai-score-board";
import { createMetadata } from "@/app/_lib/metadata";
import { prepareRouteLocale } from "@/i18n/route-locale";
import { findProblemByPublicId } from "@/lib/practice-problems/permalink";
import { problemSummaryOf } from "@mahjong-scoring/features/practice/problem-summary";

import { ProblemConditions } from "./_components/problem-conditions";
import { problemMetadata } from "./_lib/problem-metadata";

export const revalidate = 3600;

/** ビルド時には 1 件も生成しない（要求時に生成して再検証する。理由は冒頭の TSDoc） */
export function generateStaticParams(): { id: string }[] {
  return [];
}

/** `generateMetadata` とページで同じ行を 2 度読まない */
const loadProblem = cache(findProblemByPublicId);

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/problems/[id]">): Promise<Metadata> {
  const { id } = await params;
  const locale = await prepareRouteLocale(params, `/problems/${id}`);
  const problem = await loadProblem(id);
  if (problem === undefined) {
    const t = await getTranslations("notFound");
    return createMetadata({ title: t("title"), locale });
  }
  return problemMetadata(id, problem, locale);
}

export default async function ProblemPage({
  params,
}: PageProps<"/[locale]/problems/[id]">) {
  const { id } = await params;
  const locale = await prepareRouteLocale(params, `/problems/${id}`);
  const problem = await loadProblem(id);
  if (problem === undefined) notFound();

  const { request } = problem;
  // 目印は play のクエリ文字列と衝突しない形にする（ストアを play と共有するため）
  const pinnedProblem = {
    problem: JSON.stringify(request),
    key: `problem:${id}`,
    publicId: id,
  };

  return (
    <>
      {request.kind === "agari-score" ? (
        <AgariScoreBoard pinnedProblem={pinnedProblem} />
      ) : (
        <TenpaiScoreBoard pinnedProblem={pinnedProblem} />
      )}
      <ContentContainer>
        <ProblemConditions
          summary={problemSummaryOf(request)}
          locale={locale}
        />
      </ContentContainer>
    </>
  );
}
