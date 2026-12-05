import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { GlossaryTermModalProvider } from "@/app/[locale]/(user)/_components/glossary/glossary-term-modal-provider";
import { collectTermSlugsInNamespace } from "@/lib/glossary/message-terms";
import { resolveTermPreviews } from "@/lib/glossary/queries";
import { isSupportedLocale } from "@mahjong-scoring/features/i18n/locales";

/**
 * 手牌パターンの注意書きの用語を、その場のモーダルで開けるようにするレイアウト
 * 注意書きの用語モーダル
 *
 * 注意書き（`TehaiPatternNotes`）の説明文は用語集の語へリンクする。用語のモーダルを
 * 持つプロバイダが上にいないと、リンクは用語ページへの遷移に落ち、答え合わせの
 * 途中の盤面を離れてしまう（トレーニングは記録を持たないので、戻っても同じ問題は無い）。
 * 注意書きを出すのは点数を答える練習（和了形・聴牌形・点数計算・満貫の点数計算）と
 * その昇級試験、本日の問題で、play・training・result に散らばる。ページごとに包まず、
 * 練習ごとの入口の `layout.tsx` がこれを再エクスポートする。練習全体（`/practice`）の
 * 入口に置かないのは、注意書きを出さない一覧や符・役の練習にまで用語の文言を
 * 載せないため。注意書きを出す練習を足すときは、その入口にも `layout.tsx` を足す
 * （忘れても壊れず、用語のリンクが用語ページへの遷移に落ちる）。
 *
 * 用語の文言（`glossary`）はサーバーでしか読まない辞書なので、ここで引いてプレビューに
 * 解決してから渡す。載せるのは注意書きの辞書（`tehaiPatterns`）が参照する語だけ。
 *
 * レイアウトはページと独立に評価されるので、辞書を引く前に自分でロケールを確定させる
 * （`(user)/layout.tsx` と同じ理由。確定させないと配下の静的なページが動的になる）。
 */
export default async function TehaiPatternTermsLayout({
  children,
  params,
}: {
  readonly children: ReactNode;
  readonly params: Promise<{ readonly locale: string }>;
}) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  setRequestLocale(locale);

  const [t, terms] = await Promise.all([
    getTranslations("glossary"),
    resolveTermPreviews(collectTermSlugsInNamespace("tehaiPatterns")),
  ]);

  return (
    <GlossaryTermModalProvider
      terms={terms}
      viewDetailsLabel={t("viewDetails")}
      turnOffLabel={t("turnOffTermLinks")}
      closeLabel={t("closeLabel")}
    >
      {children}
    </GlossaryTermModalProvider>
  );
}
