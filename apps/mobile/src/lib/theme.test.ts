import { readFileSync } from "node:fs";

import { describe, expect, it, vi } from "vitest";

import { rankBeltColors } from "./belt-colors";
import { type Palette, PALETTES, byScheme, withAlpha } from "./theme";

/**
 * パレットの不変条件
 *
 * - web と同じ名前・同じ値: web の `globals.css` を文字列で読み、ライトは `@theme`、
 *   ダークは `@theme` に `:root[data-theme="dark"]` の上書きを重ねた値と突き合わせる
 *   （取り出し方は web の `theme-contrast.test.ts` と同じ）。パレットの鍵は kebab に
 *   直して引く（`mutedForeground` → `muted-foreground`、`surface500` → `surface-500`）。
 *   `globals.css` はこのパッケージの外にあり、turbo はそれだけが変わってもこのテストを
 *   回し直さないので、`apps/mobile/turbo.json` の `test` の `inputs` に足してある
 * - web に無い名前（Tailwind 既定の色・`white`・`vip`）は両方の外観で同じ値。一律に
 *   反転すると文字と面の両方に使う名前が片方で壊れるので、ダークで別の色が要る
 *   箇所は使う側が外観で分ける
 */
const CSS = readFileSync(
  new URL("../../../web/src/app/globals.css", import.meta.url),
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

const WEB_LIGHT = readColors(extractBlock(/@theme \{([\s\S]*?)\n\}/, "@theme"));
const WEB_DARK = {
  ...WEB_LIGHT,
  ...readColors(
    extractBlock(
      /:root\[data-theme="dark"\] \{([\s\S]*?)\n {2}\}/,
      ':root[data-theme="dark"]',
    ),
  ),
};

/** `mutedForeground` → `muted-foreground`、`surface500` → `surface-500` */
function toKebab(key: string): string {
  return key
    .replace(/([a-z])([A-Z])/g, "$1-$2")
    .replace(/([a-zA-Z])(\d)/g, "$1-$2")
    .toLowerCase();
}

const KEYS = Object.keys(PALETTES.light) as (keyof Palette)[];

/** sRGB の相対輝度（WCAG 2.x の定義） */
function relativeLuminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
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

describe("パレット", () => {
  it("ライトとダークは同じ鍵を持つ", () => {
    expect(Object.keys(PALETTES.dark).sort()).toEqual([...KEYS].sort());
  });

  it.each(KEYS.filter((key) => toKebab(key) in WEB_LIGHT))(
    "%s は web と同じ名前・同じ値（ライト・ダークとも）",
    (key) => {
      const name = toKebab(key);
      expect(PALETTES.light[key].toLowerCase()).toBe(
        WEB_LIGHT[name]?.toLowerCase(),
      );
      expect(PALETTES.dark[key].toLowerCase()).toBe(
        WEB_DARK[name]?.toLowerCase(),
      );
    },
  );

  it.each(KEYS.filter((key) => !(toKebab(key) in WEB_LIGHT)))(
    "web に無い %s は両方の外観で同じ値",
    (key) => {
      expect(PALETTES.dark[key]).toBe(PALETTES.light[key]);
    },
  );

  it("web に無い名前は Tailwind 既定の色・white・vip だけ（名前の写し間違いで突き合わせを逃さない）", () => {
    const missing = KEYS.filter((key) => !(toKebab(key) in WEB_LIGHT)).sort();
    expect(missing).toEqual(
      [
        "amber50",
        "amber100",
        "amber300",
        "amber500",
        "amber900",
        "amber950",
        "red500",
        "vip",
        "white",
      ].sort(),
    );
  });
});

describe("帯色のダーク", () => {
  const dark = rankBeltColors("dark");

  it.each(Object.entries(dark))(
    "%s の淡い面の文字は面・押している間の面に対して 4.5:1 以上",
    (_slug, belt) => {
      expect(contrastRatio(belt.tintText, belt.tint)).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(
        contrastRatio(belt.tintText, belt.tintPressed),
      ).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(
    Object.entries(dark).flatMap(([slug, belt]) =>
      belt.outline === undefined ? [] : [[slug, belt.outline] as const],
    ),
  )("%s の縁はダークのカードに対して 3:1 以上", (_slug, outline) => {
    expect(contrastRatio(outline, PALETTES.dark.card)).toBeGreaterThanOrEqual(
      3,
    );
  });

  it("縁を持つのは初段だけ（他の帯色はダークのカードで見える）", () => {
    expect(
      Object.entries(dark)
        .filter(([, belt]) => belt.outline !== undefined)
        .map(([slug]) => slug),
    ).toEqual(["dan-1"]);
  });

  it("塗り（fill）は外観で変えない", () => {
    const light = rankBeltColors("light");
    for (const [slug, belt] of Object.entries(dark)) {
      expect(belt.fill).toBe(light[slug as keyof typeof light].fill);
    }
  });
});

describe("withAlpha", () => {
  it("#rrggbb を rgba に直す", () => {
    expect(withAlpha("#fffbeb", 0.6)).toBe("rgba(255, 251, 235, 0.6)");
    expect(withAlpha("#451A03", 0.4)).toBe("rgba(69, 26, 3, 0.4)");
  });

  it("#rrggbb でない色は Error", () => {
    expect(() => withAlpha("#fff", 0.5)).toThrow();
    expect(() => withAlpha("transparent", 0.5)).toThrow();
  });
});

describe("byScheme", () => {
  it("同じ外観では同じ物を返し、factory は外観ごとに 1 回だけ呼ぶ", () => {
    const factory = vi.fn((palette: Palette, scheme: string) => ({
      card: palette.card,
      scheme,
    }));
    const get = byScheme(factory);

    const light = get("light");
    expect(get("light")).toBe(light);
    expect(light).toEqual({ card: PALETTES.light.card, scheme: "light" });

    const dark = get("dark");
    expect(get("dark")).toBe(dark);
    expect(dark).toEqual({ card: PALETTES.dark.card, scheme: "dark" });

    expect(factory).toHaveBeenCalledTimes(2);
  });
});
