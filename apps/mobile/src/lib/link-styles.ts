import { StyleSheet } from "react-native";

import { type Palette, byScheme } from "./theme";
import { themed } from "./use-theme";

function createLinkStyles(colors: Palette) {
  return StyleSheet.create({
    rowTitle: {
      fontWeight: "600",
      color: colors.foreground,
    },
    textButton: {
      fontWeight: "600",
      color: colors.action,
    },
    textButtonPressed: {
      color: colors.actionActive,
      opacity: 0.7,
    },
    inline: {
      color: colors.action,
      textDecorationLine: "underline",
    },
  });
}

/**
 * リンクの文字の体裁
 * リンクスタイル
 *
 * web はテキストリンクを「グレー + 常時下線」の 1 種類にそろえている
 * （hover でしか出ない下線はタッチ端末で見えないため）。ネイティブでは
 * 下線のリンクは web ページの記号で、押せることは行の形（全幅の行・右端の
 * 矢印・押したときの地の色）か、文字の色（アプリのアクセント色）で示すのが
 * 定石。そのため 2 種類に分ける。
 *
 * - `rowTitle` — 押せる行の題名。地の文と同じ濃さの太字で、
 *   押せることは行の形が示す（一覧・設定・目次）
 * - `textButton` — 単独で置く文字の操作（「終了する」「一覧へ
 *   戻る」「続きを読む」）。アクセント色の太字で、下線は引かない。「単独」は
 *   自分の行を持つか、並ぶものがすべて押せる語（用語の並び・かなの索引）で
 *   あること
 * - `inline` — 本文の中の語に掛けるリンク。文の中では色だけ
 *   では見分けにくいので、ここだけ下線を残す。折り返す文の中では末尾の
 *   記号を添えられないため。下線は文字と同じ色で引く（以前は淡い緑
 *   `primary300` で、小さな文字では下線が地に溶けた）
 * - 凡例の「不正解: N」のように、押せない語と同じ大きさで同じ行に並ぶ語は
 *   `InlineLink`（`components/inline-link.tsx`）。隣に同じ大きさの太字の
 *   地の文（凡例の値）があると色だけでは押せる語を見分けられず、ネイティブの
 *   `Text` の下線は太さも位置も選べず web の下線に見えないので、末尾の矢印で
 *   示す。表の中の押せる語（内訳の役名・答えの値）は語ではなく行を押せる面に
 *   し、右端の矢印で示す（`DetailTable`・答え合わせの一覧の `ResultRow`）
 *
 * 緑の塗りのボタンは「押して始める面」。文字ボタンは移動するだけの導線で、
 * 色は同じ系統でも面を持たないことで区別する。
 */
export const useLinkStyles = themed(createLinkStyles);

/**
 * リンクの体裁（ライト）
 *
 * @deprecated 外観に追従しない。{@link useLinkStyles} を使う。移行が済んだら消す
 */
export const linkStyles = byScheme(createLinkStyles)("light");
