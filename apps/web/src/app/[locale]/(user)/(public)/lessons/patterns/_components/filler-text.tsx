import { toFillerText } from "@mahjong-scoring/features/tehai-patterns/filler-text";

/**
 * 会員だけの文と同じ長さの埋め草
 * 埋め草の文
 *
 * スモークの下に敷き、続きがどれだけあるかを文を渡さずに見せる。埋め草は
 * CSS の生成内容で描く。要素の文字にすると、意味の無い文が検索エンジンに
 * ページの本文として読まれる。
 */
export function FillerText({ children }: { readonly children: string }) {
  return (
    <span
      data-filler={toFillerText(children)}
      className="before:content-[attr(data-filler)]"
    />
  );
}
