/** 牌表記に見える文字列リテラル */
const MPSZ_LITERAL =
  /(["'`])([[{(]?\d[0-9mpsz[\]{}()=+^-]*[mpsz][0-9mpsz[\]{}()=+^-]*)\1/g;

/**
 * ソースコードから、牌表記に見える文字列リテラルの中身を集める
 *
 * 引用符・バッククォートで囲まれた、数字（か開き括弧と数字）で始まりサフィックスを
 * 含む MPSZ の文字だけの並びを拾う。コメント中の例示も対象。読めるかどうかは
 * 判定しない（呼び出し側のテストが `parseExtendedMpsz` に通す）。
 */
export function findMpszLiterals(source: string): readonly string[] {
  return [...source.matchAll(MPSZ_LITERAL)].map((match) => match[2] ?? "");
}
