import type { ViewStyle } from "react-native";
import type { RankSlug } from "@mahjong-scoring/features/ranks/registry";

import { rankBeltColors } from "../lib/belt-colors";
import { panelFrameStyle } from "../lib/panel-styles";
import { type Theme, THEMES, borderWidth, byScheme } from "../lib/theme";

/** 段級位（無級を含む）の帯色一式 */
interface BeltStyle {
  /** 帯そのものの色（バッジの円・見出しの pill）。外観で変えない */
  readonly fill: string;
  /** 帯色でカードを縁取るときの枠（縁を持つ帯色はダークで縁と同じ色） */
  readonly border: string;
  /** 帯色の淡い面 */
  readonly tint: string;
  /** 淡い面に載せる文字 */
  readonly tintText: string;
  /** 淡い面を押している間の塗り */
  readonly tintPressed: string;
  /** 帯そのものの色に載せる文字・紋章 */
  readonly foreground: string;
  /**
   * 塗り（`fill`）の外側に添える 1px の明るい縁（web の `dark:ring-1`）。ダークの
   * 初段（黒）と無級（灰）だけが持ち、ライトと他の級は undefined。段級位のカードの
   * 上端の帯（{@link beltCardFrame}）もこの色にする
   */
  readonly outline: string | undefined;
}

/**
 * 無級（web の `UNRANKED_BELT_CLASSES`）。淡いグレーの円を淡いグレーで縁取ると
 * 輪郭が消えるため枠を一段濃くする。ダークでは灰の円がカードの地に埋もれるので、
 * 外側に `surface400` の縁を添え、枠もその色にする
 */
const unranked = byScheme((colors, scheme): BeltStyle => {
  const outline = scheme === "dark" ? colors.surface400 : undefined;
  return {
    fill: colors.surface200,
    border: outline ?? colors.surface300,
    tint: colors.surface100,
    tintText: colors.surface700,
    tintPressed: colors.surface200,
    foreground: colors.surface500,
    outline,
  };
});

/**
 * 段級位の帯色を引く（未取得 = 無級は undefined）
 * 帯色解決
 *
 * web の `belt-colors.ts` の `beltClass` / `beltBorderClass` /
 * `beltTintClasses` / `beltForegroundClass` をまとめたもの。色の値は
 * `lib/belt-colors.ts` が持つ。
 *
 * 帯の塗りは外観で変えない（帯色は段級位の制度の色）。ダークで変わるのは淡い面と
 * その上の文字だけ。初段の黒と無級の灰はダークのカードに埋もれるので、外側に 1px の
 * 明るい縁（`outline`）を添え、縁取りの枠（`border`）も縁と同じ色にする。web と同じ。
 *
 * @param theme 今の外観（`useTheme()`）。省略するとライト
 */
export function beltStyle(
  slug: RankSlug | undefined,
  theme: Theme = THEMES.light,
): BeltStyle {
  if (slug === undefined) return unranked(theme.scheme);
  const belt = rankBeltColors(theme.scheme)[slug];
  return {
    fill: belt.fill,
    border: belt.outline ?? belt.fill,
    tint: belt.tint,
    tintText: belt.tintText,
    tintPressed: belt.tintPressed,
    foreground: theme.colors.white,
    outline: belt.outline,
  };
}

/**
 * 段級位のカードの枠（web の `rounded-panel border border-t-2 border-panel` + `beltBorderTopClass`）
 * 帯色カード枠
 *
 * 細い枠に、上端だけ帯色の 2px の帯を敷く（1px では淡い級の帯色が細線に
 * 紛れる）。級名を掲げたカードを既定の緑で縁取ると緑がその級の色に見える
 * ため、級の色は帯が持つ。ダークで縁（`outline`）を持つ帯色（初段の黒・無級の灰）は、
 * 帯も縁の色にする（黒・灰のままではダークのカードに埋もれる）。
 *
 * @param theme 今の外観（`useTheme()`）。省略するとライト
 */
export function beltCardFrame(
  slug: RankSlug | undefined,
  theme: Theme = THEMES.light,
): ViewStyle {
  const belt = beltStyle(slug, theme);
  return {
    ...panelFrameStyle(theme.colors),
    borderTopWidth: borderWidth.belt,
    borderTopColor: belt.outline ?? belt.fill,
  };
}
