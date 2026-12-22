import { useSyncExternalStore } from "react";

/**
 * スマホ幅のメディアクエリ
 *
 * Tailwind の `md`（48rem）の裏返し。ナビゲーションがヘッダーとタブバーに
 * 切り替わる幅（`md:hidden`）と同じ境目にして、「スマホの枠で見ている間は
 * スマホの形」をそろえる。
 */
export const COMPACT_VIEWPORT_QUERY = "(width < 48rem)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(COMPACT_VIEWPORT_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

const getClientSnapshot = () =>
  window.matchMedia(COMPACT_VIEWPORT_QUERY).matches;
const getServerSnapshot = () => false;

/**
 * スマホ幅で見ているかを返すフック
 * スマホ幅判定
 *
 * 幅で「部品の構造」そのものを変えるとき（答え合わせの 3 列の表 ⇔ 行ごとに
 * 開閉する一覧）にだけ使う。余白・文字の大きさ・並びの向きのように CSS で
 * 済む出し分けは Tailwind の `md:` で書き、これを使わない。
 *
 * 両方の形を描いて CSS で片方を隠す方法は採らない。同じ `data-tour-id`・
 * 同じ文言の要素が 2 つずつ DOM に載り、ツアーが隠れた側を照らす・開閉の
 * 状態が形ごとに割れる・読み上げが隠れた側の構造に左右される、が起きる。
 *
 * サーバーと hydration 中はデスクトップ幅として描く（幅を知る手段が無い）。
 * 初期 HTML に載る置き場所（`/reference/demo`）では、スマホで JS が動くまでの
 * 間だけ表の形が見える。答え合わせは回答の後に描かれるので、練習の画面では
 * 最初から正しい形になる。判定は端末の種類ではなく幅で、デスクトップでも
 * ウィンドウを狭めればスマホの形になる。
 */
export function useIsCompactViewport(): boolean {
  return useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
}
