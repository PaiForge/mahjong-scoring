/**
 * アプリの色・角丸・余白のトークン
 * デザイントークン
 *
 * web の `globals.css`（`@theme`）と同じ値を持つ。React Native には CSS が
 * 無いので値をここに写す。色を変えるときは web の `globals.css` と一緒に直すこと。
 *
 * 見た目はフラット（web と同じ）: 線は 1px の淡い `panel` で統一し、地に置いた
 * 面（カード・ボタン・表・選択肢）は影を持たず、押しても位置を動かさない。
 * 情報の優先順位は線の太さではなく、塗り（ボタンの緑・段級位の帯色・状態色）と
 * 文字の大きさで示す。
 *
 * 色は外観（ライト / ダーク）ごとのパレット（{@link PALETTES}）で持つ。
 *
 * - パレットは web と同じ名前・同じ値。ライトは `@theme`、ダークは
 *   `:root[data-theme="dark"]` の値で、そこに無い名前はライトと同じ値にする
 *   （`primary*` はロゴの色なのでダークでも上書きしない）。「同じ名前・同じ値」を
 *   `theme.test.ts` が `globals.css` と突き合わせて保つ
 * - web に無い名前（`amber*`・`red500`・`white`・`vip`）は両方の外観で同じ値。
 *   Tailwind 既定の色を一律に反転すると、`amber100` のように文字（VIP の地の上）
 *   と面の両方に使う名前が片方で壊れる。ダークで別の色が要る箇所は使う側が
 *   外観で分ける（web の `dark:` に当たる。`useTheme().scheme` か `themed()` の
 *   第 2 引数）
 *
 * 画面からは `lib/use-theme.ts` の `useColors()` / `themed()` で引く。このモジュールは
 * Node（vitest）でも読めるよう react-native を import しない。
 */

/** 外観。OS の設定（`useColorScheme()`）に従う */
export type ColorScheme = "light" | "dark";

const LIGHT = {
  primary50: "#ecfaef",
  primary100: "#d3f5db",
  primary200: "#abebbc",
  primary300: "#76d694",
  primary400: "#35b267",
  primary500: "#00904a",
  primary600: "#007a3d",
  primary700: "#006833",
  primary800: "#00562a",
  primary900: "#034621",

  surface50: "#f8fafc",
  surface100: "#f1f5f9",
  surface200: "#e2e8f0",
  surface300: "#cbd5e1",
  surface400: "#94a3b8",
  surface500: "#64748b",
  surface600: "#475569",
  surface700: "#334155",
  surface800: "#1e293b",
  surface900: "#0f172a",

  /** カード・表・ボタン・区切り線の淡い枠（`--color-panel` = `--color-border`） */
  panel: "#dce3e0",
  background: "#f8fafc",
  card: "#ffffff",
  foreground: "#0f172a",
  mutedForeground: "#64748b",

  /*
   * 役割の色（web の `--color-action` 等と同じ名前・同じ値）。画面側は
   * primary* の段ではなく役割の名前で引く。役割の定義と値の選び方は
   * web の globals.css にある:
   *   action        主操作（主ボタン・「?」・トグルのオン）。緑の塗りはこれだけ
   *   selected      選択中（タブ・絞り込み・選択肢のタイル・タブバーの現在地）の塗り。墨
   *   brandSubtle   補助面（次の目標・自分の行・小さな値のチップ・表のハイライト）。
   *                 淡緑はこの 1 値
   *   pending       採点待ち。正誤のどちらとも読めない灰
   *   selectedRing  選択中を線・文字・記号の色で示すとき（タブバーの現在地を含む）と、
   *                 塗りの選択中（selected）の内側に重ねる線（`InsetRing`）。ダークの
   *                 selected（#25365a）は地との差が小さく、文字・記号の色に使うと
   *                 読めないため、塗り以外の選択中はこれを引く。ライトでは selected と
   *                 同じ墨なので、線を重ねても見た目は変わらない
   *   table / tableEdge 麻雀卓の面と縁（ライトは primary800 / primary900 と同値。
   *                 primary* はダークでも上書きしないので卓は名前を分けて持つ）
   *
   * ダーク（値は DARK）:
   *   action        淡い青 #b4c6ff の塗りに紺の文字 #0a1535（actionForeground）
   *   selected      紺を一段上げた地 #25365a + 明るい輪 #e2e8f0（selectedRing）。
   *                 主操作が明るい塗りなので、選択中は塗りと輪で形を分ける
   *   brandSubtle   紺の淡い面 #1b2a4e に #c9d6ff の文字（緑のままだと正解に見える）
   *   table         紺 #1a3361 / 縁 #12264d（深緑の卓は正解の緑と近くなる）
   *   状態色        塗りが明るくなり、上の文字（*Foreground）は暗い色に替わる。
   *                 塗りの上の文字を white で書くとダークで読めない
   */
  action: "#007a3d",
  actionHover: "#006833",
  actionActive: "#00562a",
  actionForeground: "#ffffff",
  selected: "#1e293b",
  selectedForeground: "#ffffff",
  selectedSubtle: "#f1f5f9",
  selectedRing: "#1e293b",
  brandSubtle: "#ecfaef",
  brandSubtleForeground: "#00562a",
  pending: "#f1f5f9",
  pendingBorder: "#94a3b8",
  table: "#00562a",
  tableEdge: "#034621",

  success: "#007a3d",
  /** success の塗りに載せる文字（ダークは暗い緑） */
  successForeground: "#ffffff",
  successSubtle: "#d3f5db",
  successStrong: "#034621",
  destructive: "#dc524a",
  /** destructive の塗りに載せる文字（ダークは暗い赤） */
  destructiveForeground: "#ffffff",
  destructiveSubtle: "#fee2e2",
  destructiveStrong: "#7f1d1d",
  warning: "#b45309",
  /** warning の塗りに載せる文字（ダークは暗い琥珀） */
  warningForeground: "#ffffff",
  warningSubtle: "#fef3c7",
  warningStrong: "#78350f",

  /*
   * Tailwind 既定の色（web の globals.css には無い）。両方の外観で同じ値。
   * ダークで別の色が要る箇所は使う側が外観で分ける（amber950 は淡い琥珀の面の
   * ダークの側、amber900 は押している間など）
   */
  amber500: "#f59e0b",
  amber300: "#fcd34d",
  amber100: "#fef3c7",
  amber50: "#fffbeb",
  amber900: "#78350f",
  amber950: "#451a03",
  red500: "#ef4444",
  /** 牌の裏打ち・点棒・トグルのつまみ・卓や帯色の塗りの上の文字。面の白は card */
  white: "#ffffff",

  /**
   * VIP（運営から付与された Pro）の地。web の VIP のラベル・帯
   * （`plan-badges.tsx`。`from-violet-900 via-purple-700 to-violet-900`）の端の色
   */
  vip: "#4c1d95",

  /** ランキングの上位3位の行の左端の縁（`--color-podium-*`） */
  podiumGold: "#e6b422",
  podiumSilver: "#b0b3b8",
  podiumBronze: "#c17f3f",
} as const;

/** 外観ごとのパレットの形。鍵はライト・ダークで同じ、値は hex（`#rrggbb`） */
export type Palette = { readonly [K in keyof typeof LIGHT]: string };

/** ダーク（web の `:root[data-theme="dark"]`）。ここに無い鍵はライトと同じ値 */
const DARK: Palette = {
  ...LIGHT,

  surface50: "#182238",
  surface100: "#1e2a44",
  surface200: "#2a3954",
  surface300: "#3d4f70",
  surface400: "#7b8ba6",
  surface500: "#93a1b8",
  surface600: "#aab6ca",
  surface700: "#c3cde0",
  surface800: "#d9e0ec",
  surface900: "#e6ebf3",

  panel: "#2a3954",
  background: "#0b1220",
  card: "#131c2e",
  foreground: "#e6ebf3",
  mutedForeground: "#93a1b8",

  action: "#b4c6ff",
  actionHover: "#c6d4ff",
  actionActive: "#9fb4f5",
  actionForeground: "#0a1535",
  selected: "#25365a",
  selectedForeground: "#ffffff",
  selectedSubtle: "#25365a",
  selectedRing: "#e2e8f0",
  brandSubtle: "#1b2a4e",
  brandSubtleForeground: "#c9d6ff",
  pending: "#1b2740",
  pendingBorder: "#64748b",
  table: "#1a3361",
  tableEdge: "#12264d",

  success: "#35b267",
  successForeground: "#002a10",
  successSubtle: "#123524",
  successStrong: "#a7ecbe",
  destructive: "#f07167",
  destructiveForeground: "#2b0808",
  destructiveSubtle: "#3a1a1f",
  destructiveStrong: "#fecaca",
  warning: "#fbbf24",
  warningForeground: "#2a1a00",
  warningSubtle: "#3a2a10",
  warningStrong: "#fde68a",
};

/** 外観ごとのパレット */
export const PALETTES: Readonly<Record<ColorScheme, Palette>> = {
  light: LIGHT,
  dark: DARK,
};

/** 外観とそのパレットの組（`useTheme()` が返す） */
export interface Theme {
  readonly scheme: ColorScheme;
  readonly colors: Palette;
}

/** 外観ごとの {@link Theme}。外観ごとに 1 つの物で、参照の比較に使える */
export const THEMES: Readonly<Record<ColorScheme, Theme>> = {
  light: { scheme: "light", colors: LIGHT },
  dark: { scheme: "dark", colors: DARK },
};

/**
 * ライトのパレット（読み込み時に固定され、外観に追従しない）
 *
 * @deprecated 外観に追従しない。画面では `useColors()` / `themed()`
 * （`lib/use-theme.ts`）、関数の中では引数で受けた `Palette` を使う。
 * 移行が済んだら消す
 */
export const colors = LIGHT;

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

/**
 * hex の色に透明度を付ける（`"#rrggbb"` → `"rgba(r, g, b, a)"`）
 * 透明度付きの色
 *
 * web の `bg-card/60` のような `/<透明度>` に当たる。パレットの値は外観で替わるので、
 * 透明度を付けた色も hex を直書きせずパレットの値から作る。
 *
 * @param hex `#rrggbb`。それ以外の形は Error
 * @param alpha 0〜1
 */
export function withAlpha(hex: string, alpha: number): string {
  if (!HEX_COLOR.test(hex)) {
    throw new Error(`withAlpha: #rrggbb ではない色: ${hex}`);
  }
  const rgb = parseInt(hex.slice(1), 16);
  const r = (rgb >> 16) & 0xff;
  const g = (rgb >> 8) & 0xff;
  const b = rgb & 0xff;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * 外観ごとに 1 回だけ作って覚える
 * 外観別キャッシュ
 *
 * `StyleSheet.create` や色の表を外観ごとに 1 つだけ作る。同じ外観では同じ物を
 * 返すので、描画のたびに作り直さず、参照の比較（`memo` 等）も効く。
 *
 * @param factory 外観のパレットと外観から値を作る。外観ごとに最初の 1 回だけ呼ぶ
 */
export function byScheme<T>(
  factory: (colors: Palette, scheme: ColorScheme) => T,
): (scheme: ColorScheme) => T {
  const cache: Partial<Record<ColorScheme, { readonly value: T }>> = {};
  return (scheme) =>
    (cache[scheme] ??= { value: factory(PALETTES[scheme], scheme) }).value;
}

/** 角丸（web の `--radius-*` を取り直した値） */
export const radius = {
  sm: 8,
  md: 10,
  lg: 14,
  xl: 18,
  "2xl": 22,
  /** 内側の情報カード・表（`--radius-panel`） */
  panel: 12,
  full: 9999,
} as const;

/**
 * 枠の太さ
 *
 * 線は 1px（`panel`）だけで組む。`belt` は段級位のカードの上端の帯色の帯
 * （web の `border-t-2`。1px では淡い級の帯色が細線に紛れる）。
 */
export const borderWidth = {
  panel: 1,
  belt: 2,
} as const;

/**
 * 画面の上に浮く層（ダイアログ等）の柔らかい影（web の `shadow-xl` 相当）
 *
 * 影は地から離れて浮く層だけが持つ。地に置かれた面には付けない。
 */
export const floatingShadow = {
  shadowColor: "#0f172a",
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.18,
  shadowRadius: 24,
  elevation: 12,
} as const;
