import type { ReactNode } from "react";

import { useLayoutClass, type LayoutClass } from "../layout";
import { Grid } from "./grid";

/** 区分 `layoutClass` の窓で一覧が持つ列の数 */
export function collectionColumns(layoutClass: LayoutClass): 1 | 2 {
  return layoutClass === "regular" ? 2 : 1;
}

/**
 * カードの一覧: compact の窓では 1 列、regular の窓（タブレット・分割の広い側）では 2 列
 *
 * **列の数は画面ではなくこの部品が決める。** 画面は窓の区分を読まず（lint
 * `local/no-layout-class`）、並べるカードを渡すだけにする。画面ごとに
 * `if (regular)` を書くと、一覧ごとに 2 列へ変わる幅や並べ方がずれる。ここで
 * 決めれば、アプリの一覧はどれも同じ幅でそろって 2 列になる。
 *
 * **並びは読む順（左から右、次の行へ）。** 先頭のカードは列の数によらず
 * 左上に来るので、一覧の途中に混ぜたもの（練習一覧の広告）も、何枚目かを
 * 保ったまま 2 列に入る。
 *
 * 行の中のカードは最も高いカードにそろう（セルは行の高さまで伸びる。カードの
 * 側は `flexGrow: 1` で伸ばす）。最後の行が 1 枚なら残りの半分は空けておく —
 * 隣の 2 倍の幅のカードは別の種類のものに見える（`Grid` の空のセル）。
 *
 * `Screen` に `wide` を渡した画面で使う。本文の列（640）のまま 2 列にすると、
 * 1 列がスマートフォンの 1 列より狭くなる。
 */
export function CollectionGrid({
  gap,
  children,
}: {
  /** カードの間隔（縦・横とも） */
  readonly gap: number;
  readonly children: ReactNode;
}) {
  const columns = collectionColumns(useLayoutClass());
  return (
    <Grid columns={columns} gap={gap}>
      {children}
    </Grid>
  );
}
