import type { ReactNode } from "react";

import { TileImageWarmup } from "@/app/[locale]/(user)/_components/tile-image-warmup";

/**
 * 牌の問題を出すルートの入口。問題が届く前に牌画像を読んでおく（`TileImageWarmup`）
 */
export default function TileWarmupLayout({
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
