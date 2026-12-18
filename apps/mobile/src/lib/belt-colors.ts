import type { RankSlug } from "@mahjong-scoring/features/ranks/registry";

import type { ColorScheme } from "./theme";

/** 段級位の帯色 */
interface BeltColors {
  /** 帯そのものの色（ピルの塗り・枠）。外観で変えない */
  readonly fill: string;
  /** 帯色の淡い面 */
  readonly tint: string;
  /** 淡い面に載せる文字 */
  readonly tintText: string;
  /** 淡い面を押している間の塗り（web の `--belt-fill-hover`） */
  readonly tintPressed: string;
  /**
   * 塗りの外側に添える 1px の明るい縁（web の `dark:ring-1`）。ダークのカードの地に
   * 埋もれる塗り（初段の黒）だけが持ち、段級位のカードの上端の帯もこの色にする
   */
  readonly outline?: string;
}

const LIGHT: Readonly<Record<RankSlug, BeltColors>> = {
  "kyu-5": {
    fill: "#f97316",
    tint: "#ffedd5",
    tintText: "#9a3412",
    tintPressed: "#fed7aa",
  },
  "kyu-4": {
    fill: "#3b82f6",
    tint: "#dbeafe",
    tintText: "#1e40af",
    tintPressed: "#bfdbfe",
  },
  "kyu-3": {
    fill: "#eab308",
    tint: "#fef9c3",
    tintText: "#854d0e",
    tintPressed: "#fef08a",
  },
  "kyu-2": {
    fill: "#22c55e",
    tint: "#dcfce7",
    tintText: "#166534",
    tintPressed: "#bbf7d0",
  },
  "kyu-1": {
    fill: "#92400e",
    tint: "#fde68a",
    tintText: "#78350f",
    tintPressed: "#fcd34d",
  },
  "dan-1": {
    fill: "#1c1917",
    tint: "#e7e5e4",
    tintText: "#1c1917",
    tintPressed: "#d6d3d1",
  },
};

/**
 * ダーク: 淡い面は同じ色相の暗い側（950。初段は stone-900）、文字は明るい側
 * （300。1級は 200・初段は stone-100）、押している間は 900（初段は stone-800）
 */
const DARK: Readonly<Record<RankSlug, BeltColors>> = {
  "kyu-5": {
    fill: LIGHT["kyu-5"].fill,
    tint: "#431407",
    tintText: "#fdba74",
    tintPressed: "#7c2d12",
  },
  "kyu-4": {
    fill: LIGHT["kyu-4"].fill,
    tint: "#172554",
    tintText: "#93c5fd",
    tintPressed: "#1e3a8a",
  },
  "kyu-3": {
    fill: LIGHT["kyu-3"].fill,
    tint: "#422006",
    tintText: "#fde047",
    tintPressed: "#713f12",
  },
  "kyu-2": {
    fill: LIGHT["kyu-2"].fill,
    tint: "#052e16",
    tintText: "#86efac",
    tintPressed: "#14532d",
  },
  "kyu-1": {
    fill: LIGHT["kyu-1"].fill,
    tint: "#451a03",
    tintText: "#fde68a",
    tintPressed: "#78350f",
  },
  "dan-1": {
    fill: LIGHT["dan-1"].fill,
    tint: "#1c1917",
    tintText: "#f5f5f4",
    tintPressed: "#292524",
    outline: "#a8a29e",
  },
};

/**
 * 段級位ごとの帯色（外観ごと）
 * 帯色
 *
 * web の `lib/ranks/belt-colors.ts`（Tailwind の色名）と同じ色を hex で持つ。
 * 5級オレンジ → 4級青 → 3級黄 → 2級緑 → 1級茶 → 初段黒。
 *
 * 帯そのものの塗り（`fill`）は外観で変えない。帯色は段級位の制度の色で、利用者が
 * 色で級を覚えている。ダークで変えるのは淡い面（`tint`・`tintPressed`）とその上の
 * 文字（`tintText`）だけで、暗い側へ寄せる（100 の面のままだとダークのカードの中で
 * 明るい面だけが浮く）。初段の黒はダークのカードの地に埋もれるが、灰に変えると
 * 黒帯に読めなくなるため、塗りは黒のまま外側に 1px の明るい縁（`outline`。
 * stone-400）を添える。web と同じ扱い。
 */
export function rankBeltColors(
  scheme: ColorScheme,
): Readonly<Record<RankSlug, BeltColors>> {
  return scheme === "dark" ? DARK : LIGHT;
}

/**
 * 段級位ごとの帯色（ライト）
 *
 * @deprecated 外観に追従しない。{@link rankBeltColors} を使う。移行が済んだら消す
 */
export const RANK_BELT_COLORS: Readonly<Record<RankSlug, BeltColors>> = LIGHT;
