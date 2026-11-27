/**
 * 満貫以上の早見表の行の名前キーから、備考の辞書キーを組む
 * 満貫表の備考キー
 *
 * 行の名前キー（core の `HIGH_SCORES` の `nameKey`）の先頭を大文字にして
 * `note` を前に付ける。`manganScoreTable` 名前空間のキーで、完成形は
 * `noteHaneman`（`haneman` の行）のようになる。web とモバイルの早見表が
 * 同じ行に同じ備考を出すためにここに置く。
 *
 * @param nameKey - 行の名前キー（`mangan`・`haneman` 等）
 */
export function manganNoteKeyOf(nameKey: string): string {
  return `note${nameKey.charAt(0).toUpperCase()}${nameKey.slice(1)}`;
}
