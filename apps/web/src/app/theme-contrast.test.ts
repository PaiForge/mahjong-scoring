import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * 配色のコントラスト比の不変条件: 文字と地の組が WCAG の基準を満たす。
 *
 * `globals.css` を文字列で読み、ライト（`@theme` の値）とダーク（`@theme` に
 * `:root[data-theme="dark"]` の上書きを重ねた値）それぞれで比を計算する。
 * 色の値を直したときに、どの組が基準を割ったかで気付けるようにするためのもの。
 * 基準は本文の大きさの文字が 4.5:1、輪・枠のような文字でない部品が 3:1。
 *
 * ライトは既存の値のうち、現に 4.5 を満たす組だけを固定している。満たさない組
 * （`surface-500` × `surface-100`、`destructive-foreground` × `destructive`）は
 * ダーク対応とは別の問題として残しており、ここで直さない。
 * `surface-900` × `table` はダークで卓の上に置く明るい文字の組で、ライトの卓の
 * 文字は白なのでライトには当てない。`brand-subtle-foreground` × `table` も、LP の
 * ヒーローの帯がダークでだけ使う組なので同じ。
 */
const CSS = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "globals.css"),
  "utf8",
);

const COLOR_DECLARATION = /--color-([\w-]+):\s*(#[0-9a-fA-F]{6})\b/g;

function readColors(block: string): Record<string, string> {
  return Object.fromEntries(
    [...block.matchAll(COLOR_DECLARATION)].map(([, name, value]) => [
      name,
      value,
    ]),
  );
}

function extractBlock(pattern: RegExp, label: string): string {
  const match = CSS.match(pattern);
  if (!match?.[1]) throw new Error(`globals.css に ${label} が見つからない`);
  return match[1];
}

const LIGHT = readColors(extractBlock(/@theme \{([\s\S]*?)\n\}/, "@theme"));
const DARK = {
  ...LIGHT,
  ...readColors(
    extractBlock(
      /:root\[data-theme="dark"\] \{([\s\S]*?)\n {2}\}/,
      ':root[data-theme="dark"]',
    ),
  ),
};

/** sRGB の相対輝度（WCAG 2.x の定義） */
function relativeLuminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** [文字・前景のトークン, 地のトークン, 使われ方] */
type Pair = readonly [string, string, string];

/** 文字の組（4.5:1） */
const TEXT_PAIRS: readonly Pair[] = [
  ["foreground", "background", "ページの地の本文"],
  ["foreground", "card", "カードの本文"],
  ["muted-foreground", "card", "カードの補足"],
  ["muted-foreground", "background", "ページの地の補足"],
  ["surface-500", "surface-100", "淡い面の上の補足"],
  ["action-foreground", "action", "主ボタンの文字"],
  ["action-foreground", "action-hover", "主ボタン（hover）"],
  ["action-foreground", "action-active", "主ボタン（押下中）"],
  ["action", "card", "副ボタンの文字"],
  ["selected-foreground", "selected", "選択中のタブ"],
  ["brand-subtle-foreground", "brand-subtle", "補助面の文字"],
  ["success-strong", "success-subtle", "正解の淡い面の文字"],
  ["success-foreground", "success", "正解の塗りの文字"],
  ["destructive-strong", "destructive-subtle", "誤りの淡い面の文字"],
  ["destructive-foreground", "destructive", "誤りの塗りの文字"],
  ["warning-strong", "warning-subtle", "注意の淡い面の文字"],
  ["warning-foreground", "warning", "注意の塗りの文字"],
  ["surface-900", "table", "卓の上の文字"],
  ["brand-subtle-foreground", "table", "LP のヒーローの帯の説明文"],
];

/** 文字でない部品の組（3:1） */
const UI_PAIRS: readonly Pair[] = [
  ["action", "card", "副ボタンの枠"],
  ["selected-ring", "card", "選択中のタイルの輪"],
];

/** ライトで固定しない組（既存の値が 4.5 に届かない・ライトでは使わない組） */
const LIGHT_EXEMPT = new Set([
  "surface-500/surface-100",
  "destructive-foreground/destructive",
  "surface-900/table",
  "brand-subtle-foreground/table",
]);

function expectPairs(
  colors: Record<string, string>,
  pairs: readonly Pair[],
  minimum: number,
) {
  for (const [fg, bg, usage] of pairs) {
    const fgValue = colors[fg];
    const bgValue = colors[bg];
    expect(fgValue, `--color-${fg} が無い`).toBeDefined();
    expect(bgValue, `--color-${bg} が無い`).toBeDefined();
    if (!fgValue || !bgValue) continue;
    const ratio = contrastRatio(fgValue, bgValue);
    expect(
      ratio,
      `${usage}: ${fg} ${fgValue} × ${bg} ${bgValue} = ${ratio.toFixed(2)}`,
    ).toBeGreaterThanOrEqual(minimum);
  }
}

describe("globals.css のコントラスト比", () => {
  it("ダークの上書きは @theme に無いトークンを作らない", () => {
    const darkOnly = Object.keys(DARK).filter((name) => !(name in LIGHT));
    expect(darkOnly).toEqual([]);
  });

  it("ダーク: 文字の組が 4.5:1 以上", () => {
    expectPairs(DARK, TEXT_PAIRS, 4.5);
  });

  it("ダーク: 輪・枠の組が 3:1 以上", () => {
    expectPairs(DARK, UI_PAIRS, 3);
  });

  it("ライト: 文字の組（既存の値で満たすもの）が 4.5:1 以上", () => {
    expectPairs(
      LIGHT,
      TEXT_PAIRS.filter(([fg, bg]) => !LIGHT_EXEMPT.has(`${fg}/${bg}`)),
      4.5,
    );
  });

  it("ライト: 輪・枠の組が 3:1 以上", () => {
    expectPairs(LIGHT, UI_PAIRS, 3);
  });
});
