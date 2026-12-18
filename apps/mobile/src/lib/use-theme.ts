import { useColorScheme } from "react-native";

import {
  type ColorScheme,
  type Palette,
  type Theme,
  THEMES,
  byScheme,
} from "./theme";

/**
 * 今の外観とそのパレット（外観に追従して色を引く hook の土台）
 * 外観の読み出し
 *
 * 外観は RN の `useColorScheme()` で読み、色は外観ごとのパレット（`lib/theme.ts` の
 * `PALETTES`）から引く。`StyleSheet` は {@link themed} で外観ごとに 1 回だけ作って
 * 覚える。読み込み時に固定される静的な `colors` は、外観の切り替えに追従しない。
 *
 * 採らなかった方法:
 * - `DynamicColorIOS` / `PlatformColor` — Android に任意の値で同じことをする手段が無く、
 *   色を文字列として扱う箇所（SVG・透明度の合成・色の比較）と web 版で壊れる
 * - react-native-unistyles — ネイティブの依存と babel の書き換えを持ち込み、SDK の
 *   更新を第三者のネイティブ実装に縛る。色を props で渡す箇所は結局 hook が要る
 * - 外観が変わったら JS を読み直す — 解答中の状態を失う
 *
 * 外観は OS の設定に従うだけで、アプリ内に外観の設定を置かない。Apple の HIG が
 * "Avoid offering an app-specific appearance setting." と明記している（設定が 2 か所に
 * なり、OS の切り替えに応じないと壊れて見える）。言語も OS に任せている
 * （`lib/app-locale.ts`）。アプリの設定はログイン中だけ使える場所にあり、ゲストが
 * 選べない。Android は In-app の 3 択を推奨するが既定は System default なので、
 * OS に従うだけでも既定の振る舞いは同じ。
 *
 * アプリ内の設定を足すときは `Appearance.setColorScheme()` を呼ぶ。ネイティブの
 * 部品ごと外観が上書きされ、`useColorScheme()` もその値を返すので、
 * {@link useTheme} 以下は変えずに済む。
 *
 * OS がダークのときだけダーク。`light`・`unspecified`・`null`（取れない）はライト。
 */
export function useTheme(): Theme {
  return useColorScheme() === "dark" ? THEMES.dark : THEMES.light;
}

/** 今の外観のパレット（アイコンの `color` など、props で色を渡すとき） */
export function useColors(): Palette {
  return useTheme().colors;
}

/**
 * 外観ごとに 1 回だけ作るスタイル・色の表を引く hook を作る
 * 外観別スタイル
 *
 * モジュールの直下で `const useStyles = themed((colors) => StyleSheet.create({ … }))`
 * と置き、コンポーネントの先頭で `const styles = useStyles()` と呼ぶ。同じ外観では
 * 同じ物を返す。ダークだけ別の値が要るときは第 2 引数の外観で分ける（web の `dark:`）。
 *
 * @param factory 外観のパレットと外観から値を作る。外観ごとに最初の 1 回だけ呼ぶ
 */
export function themed<T>(
  factory: (colors: Palette, scheme: ColorScheme) => T,
): () => T {
  const forScheme = byScheme(factory);
  function useThemed(): T {
    return forScheme(useTheme().scheme);
  }
  return useThemed;
}
