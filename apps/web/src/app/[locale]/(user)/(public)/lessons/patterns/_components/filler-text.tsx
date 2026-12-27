import { stripTermMarkup } from "@mahjong-scoring/features/glossary/term-markup";

/** 全角の文字の代わりに並べる文字。ぼかして見せるので、読ませるものではない */
const FILLER = [..."手牌の形と待ちを見て符と翻を数える"];

/** 文字数・改行・半角と全角の別を保って、文を埋め草に置き換える */
function toFiller(text: string): string {
  return [...stripTermMarkup(text)]
    .map((char, index) => {
      if (/\s/.test(char)) return char;
      if (/[!-~]/.test(char)) return "0";
      return FILLER[index % FILLER.length];
    })
    .join("");
}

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
      data-filler={toFiller(children)}
      className="before:content-[attr(data-filler)]"
    />
  );
}
