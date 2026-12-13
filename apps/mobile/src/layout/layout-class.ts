/**
 * 窓の区分: `compact`（スマートフォン、またはそれほどの幅のタブレットの窓）か
 * `regular`（2 列目を置ける幅）
 *
 * **読むのは共通の部品だけ**（`src/components/` の、一覧の列数や解答中の画面の
 * 枠を決める部品）。機能の画面は読まない（lint `local/no-window-size`）。理由は
 * `content-width.ts` が窓の大きさを機能から隠すのと同じ — 区分を読めた画面は
 * `if (regular)` を書き、次の画面もそれぞれに並べ方を変える。画面は何を持つか
 * （一覧・手牌と解答欄）を共通の部品に渡し、部品が区分に合わせて並べるので、
 * 同じ種類の画面はそろって変わる。
 *
 * **境目は 600。** Android の window size class が compact から medium に変わる幅。
 * iPad の全画面・Split View の広い側・Android タブレット・開いた折りたたみ端末が
 * `regular`、縦向きのスマートフォン・Slide Over・分割の狭い側が `compact`。iOS の
 * 境目は別の位置にあり、幅 600〜約 700 の iPad の窓は UIKit では横が compact
 * （シートが下端から出る）だが、ここでは `regular`。両者がそろうことに頼る部品は
 * 無い — シートは自分の幅を OS に任せ（`components/bottom-sheet.tsx`）、区分を
 * 読む部品は、どちらも 600 で成り立つ並べ方の間で選ぶだけ。
 *
 * 端末ではなく窓の区分。`isTablet` はスマートフォンほどの窓で開いたタブレットで
 * 誤る。`content-width.ts` のフックと同じく `useWindowDimensions` から導くので、
 * 大きさの変更・回転・分割で描き直され、Provider は要らない。
 */
import { useWindowDimensions } from "react-native";

export type LayoutClass = "compact" | "regular";

/** `regular` になる最も狭い窓の幅（pt / dp） */
export const REGULAR_MIN_WIDTH = 600;

/** 幅 `windowWidth` の窓の区分 */
export function layoutClassFor(windowWidth: number): LayoutClass {
  return windowWidth >= REGULAR_MIN_WIDTH ? "regular" : "compact";
}

/** 今の窓の区分 */
export function useLayoutClass(): LayoutClass {
  const { width } = useWindowDimensions();
  return layoutClassFor(width);
}
