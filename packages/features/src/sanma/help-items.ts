/**
 * 三麻のルールの説明に並べる項目（辞書 `common.sanma.help.items.<項目>` のキー）
 * 三麻ルール説明の項目
 *
 * 並びは、点数に効く順（ツモの支払い → 翻が増える抜きドラ → 盤面に出る牌 →
 * 符と満貫 → まれな役満）。web の `SanmaRulesModal` とアプリの同名の部品が
 * 同じ並びで出す。各項目は見出し（`title`）と本文（`body`）を持つ
 * （完成形のキーの例: `common.sanma.help.items.tsumoLoss.title`）。
 */
export const SANMA_HELP_ITEMS = [
  "tsumoLoss",
  "nukiDora",
  "tiles",
  "fu",
  "yakuman",
] as const;
