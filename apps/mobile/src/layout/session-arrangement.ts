/**
 * 解答中の画面（チャレンジ・トレーニング・模試・和了形 / 聴牌形の点数計算・本日の問題）で、
 * 手牌と解答欄をどう並べるか: `stacked`（手牌の下に問い・解答欄。スマートフォンと
 * 縦向きのタブレット）か `sideBySide`（左に手牌、右に問い・解答欄。横向きのタブレット）
 *
 * **横に並べるのは、regular で横長の窓に、手牌が倍率 1 で収まる幅が残るときだけ。**
 * 縦に積むと手牌の帯と解答欄でスマートフォン 1 台ぶんの高さを使う。iPad の横は
 * 高さが 744〜1024 しかなく、ヘッダーと下端の帯を引くと、役の一覧・点数の選択欄・
 * 符の内訳は下へスクロールしないと届かない。横に並べれば解答欄は窓の高さを丸ごと
 * 使える。縦長の regular の窓（iPad の縦・開いた折りたたみ端末）は縦に積む高さが
 * あるので積んだまま。横長でも狭い窓（Stage Manager の小さな窓）では、手牌を
 * 縮めてまで並べず積む — 牌が小さくなると問題そのものが読みにくくなり、並べた
 * 得より損が大きい。
 *
 * 読むのは共通の部品（`components/session-panes.tsx` と、列の幅と下端の帯を
 * 合わせる `components/screen.tsx`）だけ（lint `local/no-layout-class`）。盤面は
 * 手牌と解答欄を部品に渡し、どちらの並べ方になったかを知らない（理由は
 * `layout-class.ts` と同じ）。
 *
 * 窓の大きさから導く純関数なので、回転・分割・大きさの変更で描き直される。
 */
import { useWindowDimensions } from "react-native";

import { layoutClassFor } from "./layout-class";

export type SessionArrangement = "stacked" | "sideBySide";

/**
 * 解答欄の列の幅
 *
 * 解答欄（点数の選択欄・役の一覧・符の選択肢・点数の入力）はスマートフォンの幅で
 * 組んである。大きめのスマートフォンの本文（幅 440 の窓から左右 16 を引いた 408）と
 * ほぼ同じにし、並べても選択肢の段組みが変わらないようにする。
 */
export const SESSION_ANSWER_PANE_WIDTH = 400;

/** 手牌の列と解答欄の列の間隔 */
export const SESSION_PANE_GAP = 24;

/**
 * 手牌の列の最も狭い幅
 *
 * 門前の 13 枚 + 和了牌（基準の手、464）が倍率 1 で収まる幅に、手牌の枠
 * （`TehaiDisplay` の内側に置く形の左右の余白と線、約 26）を足して丸めたもの。
 * これより狭くなる窓では並べない。
 */
export const SESSION_HAND_PANE_MIN_WIDTH = 496;

/**
 * 手牌の列の最も広い幅
 *
 * 列の中で手牌は約 1.5 倍まで大きくなる（`components/session-panes.tsx`）。
 * それより広くしても余白が増えるだけなので、広い窓では 2 列の組を中央に置く。
 */
export const SESSION_HAND_PANE_MAX_WIDTH = 720;

/**
 * 窓の左右の余白（`Screen` の本文の左右の余白と同じ値）
 *
 * 並べたときの 2 列の組は、窓からこの余白を引いた幅に収める。
 */
export const SESSION_GUTTER = 16;

/** 並べ方と、横に並べるときの各列の幅 */
export type SessionLayout =
  | { readonly arrangement: "stacked" }
  | {
      readonly arrangement: "sideBySide";
      /** 手牌の列の幅 */
      readonly handPaneWidth: number;
      /** 解答欄の列の幅 */
      readonly answerPaneWidth: number;
      /** 2 列と間隔を合わせた幅（本文の列の幅。左右の余白を含まない） */
      readonly panesWidth: number;
    };

const STACKED: SessionLayout = { arrangement: "stacked" };

/** 大きさ `size` の窓での並べ方 */
export function sessionLayoutFor({
  width,
  height,
}: {
  readonly width: number;
  readonly height: number;
}): SessionLayout {
  if (layoutClassFor(width) !== "regular" || width <= height) return STACKED;
  const handRoom =
    width - SESSION_GUTTER * 2 - SESSION_PANE_GAP - SESSION_ANSWER_PANE_WIDTH;
  if (handRoom < SESSION_HAND_PANE_MIN_WIDTH) return STACKED;
  const handPaneWidth = Math.min(handRoom, SESSION_HAND_PANE_MAX_WIDTH);
  return {
    arrangement: "sideBySide",
    handPaneWidth,
    answerPaneWidth: SESSION_ANSWER_PANE_WIDTH,
    panesWidth: handPaneWidth + SESSION_PANE_GAP + SESSION_ANSWER_PANE_WIDTH,
  };
}

/** 今の窓での並べ方 */
export function useSessionLayout(): SessionLayout {
  const { width, height } = useWindowDimensions();
  return sessionLayoutFor({ width, height });
}
