/**
 * `next/image` のテスト用スタブ
 * 画像モック
 *
 * テスト環境には画像の最適化（ローダー・サイズの解決）が無いので、`Image` を
 * `src` と `alt` だけを持つ素の `<img>` に置き換える。検証するのは代替テキストと
 * 参照先だけで、Next だけが読む props（`width`・`priority`・`sizes` 等）は捨てる:
 *
 * ```ts
 * vi.mock("next/image", async () => await import("@/test/next-image-mock"));
 * ```
 *
 * このモジュールはテスト専用。
 */
export default function Image({
  src,
  alt,
}: {
  readonly src: string;
  readonly alt: string;
}) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} />;
}
