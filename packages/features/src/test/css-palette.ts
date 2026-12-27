/**
 * 配色のテストが使う、`globals.css` の色の読み取りとコントラスト比の計算
 * 配色テストヘルパー
 *
 * web は自分の配色の比を、アプリはパレットが web と同じ値であることを確かめる。
 * CSS の書き方が変わったときに直す場所をここだけにする。CSS の読み込みは
 * それぞれのテストが行う。
 *
 * このモジュールはテスト専用。
 */

const COLOR_DECLARATION = /--color-([\w-]+):\s*(#[0-9a-fA-F]{6})\b/g;

/** トークン名（kebab）から色（#rrggbb）を引く表 */
export type CssColors = Record<string, string>;

function readColors(block: string): CssColors {
  return Object.fromEntries(
    [...block.matchAll(COLOR_DECLARATION)].map(([, name, value]) => [
      name,
      value,
    ]),
  );
}

function extractBlock(css: string, pattern: RegExp, label: string): string {
  const match = css.match(pattern);
  if (!match?.[1]) throw new Error(`globals.css に ${label} が見つからない`);
  return match[1];
}

/**
 * ライト（`@theme` の値）とダーク（`@theme` に `:root[data-theme="dark"]` の
 * 上書きを重ねた値）の色を読む
 *
 * @param css - `globals.css` の中身
 */
export function readCssPalettes(css: string): {
  readonly light: CssColors;
  readonly dark: CssColors;
} {
  const light = readColors(
    extractBlock(css, /@theme \{([\s\S]*?)\n\}/, "@theme"),
  );
  const dark = readColors(
    extractBlock(
      css,
      /:root\[data-theme="dark"\] \{([\s\S]*?)\n {2}\}/,
      ':root[data-theme="dark"]',
    ),
  );
  return { light, dark: { ...light, ...dark } };
}

/** sRGB の相対輝度（WCAG 2.x の定義） */
function relativeLuminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** 2 色のコントラスト比（WCAG 2.x の定義。1〜21） */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
