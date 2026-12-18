/**
 * 選択中のタイルの見た目
 * 選択中配色
 *
 * 練習の設定（出題設定のタイル）・待ち牌の選択・通報の理由など、
 * 「並んだ中から今どれを選んでいるか」を示す枠と塗り。選択中は墨の枠と
 * 内側のリング（塗りだけに頼らない）で示し、緑を使わない — 緑の塗りは
 * 主操作（押して始める面）の記号で、選んだだけのタイルが緑になると
 * 「押せば始まる」「正解した」と読めてしまう（色の役割は `globals.css`）。
 *
 * 枠とリングは `selected` ではなく `selected-ring` で描く。ライトでは両者は
 * 同じ墨だが、ダークでは `selected` が「紺を一段上げた地」（タブ・ページ送りの
 * 塗り）、`selected-ring` が「明るい輪」と別の値になる。ダークの主操作は明るい
 * 塗りなので、選択中まで明るく塗ると押す所と区別が付かない — 選択中は暗い地と
 * 明るい輪の「形」で示す。`selected` 一つを塗りと輪の両方に使うと、ダークで
 * どちらかが成り立たない。
 *
 * 枠の形・余白は持たないので、各タイルの class に足して使う。
 */
export const SELECTED_TILE_CLASSES =
  "border-selected-ring bg-selected-subtle ring-1 ring-inset ring-selected-ring";

/**
 * 選んでいないタイル。hover は灰で、押せることだけを示す。地はカードの面
 * （`bg-card`）で、ダークでは紺の面に変わる
 */
export const UNSELECTED_TILE_CLASSES =
  "border-surface-300 bg-card hover:border-surface-400 hover:bg-surface-50";
