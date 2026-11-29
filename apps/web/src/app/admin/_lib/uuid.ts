/** Postgres の uuid 型が受け付ける形（8-4-4-4-12 の 16 進。版・変種のビットは見ない） */
const UUID_SHAPE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * URL から受け取った ID が uuid の形か
 * UUID形判定
 *
 * 詳細ページは ID を DB の uuid 列と比べる。形の違う文字列を渡すと Postgres が
 * 型の変換で例外を投げて 500 になるため、問い合わせる前にこれで弾いて 404 にする。
 * 版・変種のビットは見ない（`z.uuid()` と違い、DB が受け付けるものはすべて通す）。
 *
 * @param id - 動的セグメントの値
 */
export function isUuidShape(id: string): boolean {
  return UUID_SHAPE.test(id);
}
