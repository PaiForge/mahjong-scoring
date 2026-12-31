import type { ReactNode } from "react";

import { TileImageWarmup } from "@/app/[locale]/(user)/_components/tile-image-warmup";
import TehaiPatternTermsLayout from "@/app/[locale]/(user)/(public)/practice/_components/tehai-pattern-terms-layout";

/**
 * 問題ページの入口
 *
 * 答え合わせの注意書きの用語を盤面を離れずにモーダルで開けるようにし
 * （`TehaiPatternTermsLayout`）、盤面が組み立つ前に牌画像を読んでおく
 * （`TileImageWarmup`）。本日の問題の入口と同じ。
 */
export default function ProblemLayout({
  children,
  params,
}: {
  readonly children: ReactNode;
  readonly params: Promise<{ readonly locale: string }>;
}) {
  return (
    <TehaiPatternTermsLayout params={params}>
      <TileImageWarmup />
      {children}
    </TehaiPatternTermsLayout>
  );
}
