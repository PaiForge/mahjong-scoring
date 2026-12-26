/**
 * トグル（淡い枠の中に選択肢を並べる切り替え UI）の見た目
 * トグルclass
 *
 * `ToggleGroup`（button）と期間セレクター（`next/link`）で要素が違うだけの
 * 同じパーツ。以前はそれぞれが class 一式を持っており、角丸・配色・
 * フォントウェイト・ホバー色が少しずつ食い違っていた。
 */

/**
 * 外枠の寸法（枠の太さ・内側の余白・角丸）
 *
 * 色を持たないので、灰色の矩形で描くスケルトンからも使える。高さを固定の
 * `h-*` で近似せずに実物と揃えるための共有点（{@link TOGGLE_ITEM_METRICS_CLASSES}
 * と対で使う）。
 */
const TOGGLE_GROUP_CONTAINER_METRICS_CLASSES = "flex rounded-md border p-0.5";

/** 外枠 */
export const TOGGLE_GROUP_CONTAINER_CLASSES = `${TOGGLE_GROUP_CONTAINER_METRICS_CLASSES} border-panel bg-surface-50`;

/**
 * 選択肢1つ分の寸法（左右の余白・字送り）
 *
 * 外枠と同じくスケルトンと共有するため、色と状態変化を含めない。
 * 左右の余白は狭い画面で一段詰める。トグルを 3 つ横に並べる画面
 * （点数早見表）がモバイル幅では 1 行に収まらず、グループが 2 段に
 * 折り返してしまうため。
 */
const TOGGLE_ITEM_METRICS_CLASSES =
  "whitespace-nowrap rounded-sm px-2 py-1 text-xs font-bold sm:px-3";

/**
 * 選択中・それ以外の色（選択肢の寸法によらず同じ）
 *
 * 選択中は塗り（`bg-selected`）に内側の輪（`selected-ring`）を重ねる。ライトでは
 * 輪は塗りと同じ墨で見えないが、ダークでは塗りが紺を一段上げた暗い地になり、
 * 塗りだけでは地との差が小さいので明るい輪で選択中を示す。
 */
function toggleStateClasses(isActive: boolean): string {
  return isActive
    ? "bg-selected text-selected-foreground ring-1 ring-inset ring-selected-ring"
    : "text-surface-500 hover:bg-surface-100 hover:text-foreground";
}

/**
 * 選択肢1つ分
 *
 * @param isActive - 選択中かどうか
 */
export function toggleItemClasses(isActive: boolean): string {
  return `${TOGGLE_ITEM_METRICS_CLASSES} transition-colors ${toggleStateClasses(isActive)}`;
}

/**
 * 画面を切り替えるタブ1つ分の寸法（幅いっぱいに等分し、高さは 44px）
 *
 * 色を含めない。読み込み中の灰色の箱と共有する。
 */
export const TOGGLE_TAB_METRICS_CLASSES =
  "flex min-h-11 flex-1 items-center justify-center rounded-md px-4 text-sm font-bold";

/**
 * 画面を切り替えるタブ1つ分
 *
 * 表示を絞り込む {@link toggleItemClasses} と違い、面ごと入れ替える大きな切り替え
 * （練習の「基礎練習 / 実戦練習」、通知の「あなた宛て / お知らせ」）に使う。
 *
 * @param isActive - 選択中かどうか
 */
export function toggleTabClasses(isActive: boolean): string {
  return `${TOGGLE_TAB_METRICS_CLASSES} transition-colors ${toggleStateClasses(isActive)}`;
}
