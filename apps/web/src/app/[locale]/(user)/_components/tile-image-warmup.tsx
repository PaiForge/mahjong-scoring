"use client";

import { useEffect } from "react";

import { TILE_IMAGE_URLS } from "@/app/_contexts/tile-image-context";

/**
 * 全種類の牌画像を先に読んでおく
 * 牌画像の先読み
 *
 * `Hai` は牌の枠（白地）を先に描き、画像（背景が透明な WebP）を上に重ねる。
 * 問題が届いて手牌を描いた時点で画像がまだ無いと、届くまでの間すべての牌が
 * 白（何も描かれていない牌）に見える。手牌の中身は問題が届くまで分からないので、
 * 練習・試験・体験・本日の問題の入口に居る間に 35 枚（合計 360KB ほど）を全部読んでおく。
 *
 * `<link rel="preload">` にしないのは、そのページで使わない牌ごとに Chrome が
 * 「preload したが数秒使われなかった」と警告するため。`Image` で読むと HTTP
 * キャッシュとメモリ上の画像キャッシュに乗り、後から同じ URL の `<img>` は待たずに
 * 描ける。2 回目以降の訪問は `next.config.ts` の `/tiles` の Cache-Control で
 * HTTP キャッシュから出る。
 *
 * 置き場所は牌の問題を出すルートの `layout.tsx`（`/practice`・`/exam`・`/try` は
 * `TileImageWarmupLayout` を再エクスポートし、`/daily-problem` は直接置く）。
 * サーバーで HTML に牌を描く読み物（レッスン・用語集）は
 * 初期 HTML に `<img>` があり、先読みしても早くならないので置かない。
 */
export function TileImageWarmup() {
  useEffect(() => {
    for (const url of TILE_IMAGE_URLS) {
      const image = new Image();
      image.decoding = "async";
      image.src = url;
    }
  }, []);

  return null;
}
