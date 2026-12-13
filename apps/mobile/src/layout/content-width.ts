/**
 * 画面の本文が使える幅と、窓の大きさを読む唯一の入口
 *
 * **機能のコードは窓の大きさを読まない。このモジュールを通す。** `useWindowDimensions`
 * （と `Dimensions`）を読むのは `src/layout/` と、自分が描くシートの大きさを決める
 * `components/bottom-sheet.tsx` だけ（lint `local/no-window-size`）。ほかは
 * `useContentWidth` / `useContentSize` を使う。窓の幅を持った画面は、次に
 * `if (width >= …)` を書き、次の画面もそれぞれの境目で同じことをする。幅を
 * 持たなければ分岐のしようが無く、どの幅でも成り立つ 1 つの形で組むことになる。
 * 代わりに `isTablet` を配る案は採らない — iPad の Split View・Slide Over の
 * ように、タブレットでもスマートフォンほどの窓で開くことがあり、端末で決めると誤る。
 *
 * **本文の列は区分を要らない。** `maxWidth: CONTENT_MAX_WIDTH` で中央に置く 1 つの
 * スタイルで、上限より狭い窓ではただの全幅になる。広い窓で並べ方を変える部品
 * （一覧の 2 列等）は `layout-class.ts` の区分を読み、それも共通の部品だけが読む。
 *
 * **640 の理由。** Material 3 のボトムシートの最大幅（Android で実測）で、iOS の
 * 中央のフォームのカード（約 580pt）・読みやすい本文の幅（約 672pt）の間にある。
 * どちらの OS でも OS 自身の列と同じくらいの幅に読める。どのスマートフォンの窓も
 * これより狭いので、スマートフォンでは何も変わらない。上限は `Screen` が掛け、
 * 画面ごとには掛けない（50 を超える画面に同じ 1 行が散る）。
 *
 * **来る窓。** スマートフォンでは縦向き固定。タブレットでは固定できない —
 * 窓は回り、他のアプリと分割され、iPad では大きさを自由に変えられる。Android 16 は
 * 最小幅 600dp 以上の画面でアプリの向きの固定を無視し、iPadOS 26 は全画面だけで
 * 動く宣言（`UIRequiresFullScreen`）を非推奨にした。だから向きはここで決めず、
 * 本文・一覧・シートがどの向き・どの幅でも崩れないことを約束する。
 *
 * どのフックも `useWindowDimensions` から導くので、大きさの変更・分割・回転で
 * 呼び出し側が描き直される。Provider は要らない。
 */
import { useWindowDimensions, type ViewStyle } from "react-native";

/** 本文の列の最大幅（pt / dp） */
export const CONTENT_MAX_WIDTH = 640;

/**
 * 一覧（カードを列に並べる画面）の本文の最大幅
 *
 * 大きめのスマートフォン 1 台ぶん（約 480）の列を 2 つ並べる幅。iPad の縦
 * （820）はこれより狭いので全幅を使い、横では中央に置く。文章をこの幅で
 * 1 行に流すと長すぎて読みにくいので、列に並べる画面だけが使う
 * （`Screen` の `wide`）。
 */
export const WIDE_CONTENT_MAX_WIDTH = 960;

/** 幅 `windowWidth` の窓での本文の列の幅 */
export function contentWidthFor(windowWidth: number): number {
  return Math.min(windowWidth, CONTENT_MAX_WIDTH);
}

/** 今の窓での本文の列の幅（左右の余白を含む） */
export function useContentWidth(): number {
  const { width } = useWindowDimensions();
  return contentWidthFor(width);
}

/**
 * 窓のうち、本文の列の左右それぞれの外側に残る幅
 *
 * スマートフォンでは列が窓そのものなので 0。列の中に置くが地を窓の端まで
 * 伸ばしたい部品（手牌の緑の帯）が、左右へこの分だけ広げる。
 */
export function useContentColumnMargin(): number {
  const { width } = useWindowDimensions();
  return Math.max(0, (width - contentWidthFor(width)) / 2);
}

/**
 * 幅は `useContentWidth()`、高さは窓の高さ。高さには上限を掛けない
 * （列は細くするが、低くはしない）
 */
export function useContentSize(): { width: number; height: number } {
  const { width, height } = useWindowDimensions();
  return { width: contentWidthFor(width), height };
}

/**
 * 本文の列のスタイル: `CONTENT_MAX_WIDTH` までは全幅、それより広い窓では中央に置く
 *
 * `width: "100%"` は `alignSelf: "center"` と組で要る。無いと中央に寄せた箱が
 * 中身の幅まで縮む。
 */
export const contentColumn: ViewStyle = {
  width: "100%",
  maxWidth: CONTENT_MAX_WIDTH,
  alignSelf: "center",
};

/** 一覧を並べる画面の `contentColumn` */
export const wideContentColumn: ViewStyle = {
  ...contentColumn,
  maxWidth: WIDE_CONTENT_MAX_WIDTH,
};
