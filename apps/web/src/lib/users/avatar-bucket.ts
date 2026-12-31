/**
 * アバター画像を置く Storage バケット
 * アバターのバケット
 *
 * 保存・削除（`avatar.ts`）と退会の後始末（`delete-account.ts`）が同じ場所を見る
 * ための定義。食い違うと、退会した人の画像が公開バケットに残る。退会の側に画像の
 * 変換（sharp）を読み込ませないよう、`avatar.ts` とは別のファイルに置く。
 */
export const AVATAR_BUCKET = "avatars";
