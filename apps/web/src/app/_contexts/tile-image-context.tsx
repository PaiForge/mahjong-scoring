"use client";

import type { ReactNode } from "react";
import {
  createTileImageResolver,
  TILE_IMAGE_FILE_NAMES,
  TileImageProvider,
} from "@pai-forge/mahjong-react-ui";

/**
 * 牌画像の参照先。`public/tiles/<name>.webp`（`pnpm --filter web tiles:generate` の生成物）
 */
const resolveTileImage = createTileImageResolver({
  baseUrl: "/tiles",
  extension: ".webp",
});

/**
 * 全種類の牌（34 種 + 裏面）の画像 URL。先読み（`TileImageWarmup`）が使う
 *
 * 種類の表（`TILE_IMAGE_FILE_NAMES`）のキーは牌の ID（数値）と `"back"` が混ざり、
 * `Object.keys` では文字列になって `resolveTileImage` に渡せない。値（ファイル名）から
 * `createTileImageResolver` と同じ規則（`.png` を `.webp` に替えて `/tiles/` の下）で組む。
 */
export const TILE_IMAGE_URLS: readonly string[] = Object.values(
  TILE_IMAGE_FILE_NAMES,
).map((name) => `/tiles/${name.replace(/\.png$/, ".webp")}`);

/**
 * アプリ全体の牌画像を静的ファイルに向ける Provider
 * 牌画像プロバイダ
 *
 * @pai-forge/mahjong-react-ui の `Hai` は `TileImageProvider` の配下でだけ描ける。
 * 同梱画像（base64 の data URI）を使う道もあるが、それだと牌を並べるページの
 * HTML に画像本体が埋め込まれ（`/practice` は 5.3MB、教本の章は 0.9MB。
 * 2026-09 に本番で実測）、ブラウザのキャッシュにも乗らない。ルートレイアウトで
 * これに包み、全ページの牌を `/tiles/*.webp` に向ける。
 *
 * `@pai-forge/mahjong-react-ui/bundled-images`（同梱画像のエントリ、2.3MB）は
 * web では import しない。0.5.0 までは本体のエントリが画像を抱えていたため、
 * この Provider を置くだけで全ページが 2.3MB（brotli 1.7MB）の JS を読み、
 * PageSpeed のモバイルの LCP が 12 秒超と判定されていた（2026-10 に実測）。
 */
export function AppTileImageProvider({
  children,
}: {
  readonly children: ReactNode;
}) {
  return (
    <TileImageProvider resolve={resolveTileImage}>{children}</TileImageProvider>
  );
}
