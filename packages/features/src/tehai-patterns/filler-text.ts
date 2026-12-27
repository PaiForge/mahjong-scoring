import { stripTermMarkup } from "../glossary/term-markup";

/** 全角の文字の代わりに並べる文字。ぼかして見せるので、読ませるものではない */
const FILLER = [..."手牌の形と待ちを見て符と翻を数える"];

/**
 * 文を、同じ長さの埋め草に置き換える
 * 埋め草化
 *
 * 解説の会員だけの後半を、ゲストにスモーク越しに見せるときに下へ敷く。続きが
 * どれだけあるかを、文そのものを渡さずに伝える。文字数・改行・半角と全角の別を
 * 保つので、折り返しと高さが本文とほぼ揃う。
 *
 * @param text - 辞書から引いた文（用語マークアップを含んでよい）
 */
export function toFillerText(text: string): string {
  return [...stripTermMarkup(text)]
    .map((char, index) => {
      if (/\s/.test(char)) return char;
      if (/[!-~]/.test(char)) return "0";
      return FILLER[index % FILLER.length];
    })
    .join("");
}
