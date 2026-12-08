import type { ReactNode } from "react";

import { TileImageWarmup } from "@/app/[locale]/(user)/_components/tile-image-warmup";

/**
 * 牌の問題を出すルートの入口のレイアウト。問題が届く前に牌画像を読んでおく（`TileImageWarmup`）
 *
 * `/practice`・`/exam`・`/try` の `layout.tsx` がこれを再エクスポートする。
 * `/daily-problem` は用語のモーダルと重ねるため、自分の `layout.tsx` で `TileImageWarmup` を置く。
 */
export default function TileImageWarmupLayout({
  children,
}: {
  readonly children: ReactNode;
}) {
  return (
    <>
      <TileImageWarmup />
      {children}
    </>
  );
}
