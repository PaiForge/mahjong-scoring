/**
 * 配色（ライト / ダーク）の設定
 * 配色設定
 *
 * 設定は端末ごとに localStorage の `mahjong-scoring:theme` へ `system` / `light` /
 * `dark` の文字列で持つ（既定は `system` = OS の設定に従う）。ダークは
 * `<html data-theme="dark">` のときだけ効く（値は `globals.css` の
 * `:root[data-theme="dark"]`）。属性は 3 か所が付ける:
 *
 * - `ThemeScript` — `<head>` のインラインスクリプト。描画前に付けてちらつきを防ぐ
 * - `ThemeWatcher` — `system` の間の OS の切り替えと、他のタブでの変更に追従する
 * - `useThemePreference` の setter — 設定画面で選んだとき
 *
 * @design 属性は描画前のインラインスクリプトが付け、cookie を使わない
 * ページは静的生成なので、サーバーで cookie を読んで `<html>` に属性を載せると
 * 全ページが動的レンダリングになる。CSP は `script-src` を持たない
 * （`next.config.ts`）のでインラインスクリプトは通る。
 *
 * @design 表示設定の zustand ストアに入れない
 * ストアの保存形式は JSON で、描画前のスクリプトが読むには解析が要る。ストアは
 * `packages/features` でアプリと共有しており、web だけの配色を混ぜたくない。
 * そのため素の文字列を専用の鍵に置く。
 *
 * 管理画面（`admin/layout.tsx`）はこの仕組みを持たず、属性が無いので常にライト。
 */

/** 利用者が選ぶ配色。`system` は OS の設定（`prefers-color-scheme`）に従う */
export type ThemePreference = "system" | "light" | "dark";

/** 実際に `<html data-theme>` へ付ける配色 */
export type ResolvedTheme = "light" | "dark";

/** 設定を置く localStorage の鍵。値は {@link ThemePreference} の文字列そのまま */
export const THEME_STORAGE_KEY = "mahjong-scoring:theme";

/** 保存が無い・読めないときの設定 */
export const DEFAULT_THEME_PREFERENCE: ThemePreference = "system";

/** 選べる配色（設定画面の並び順） */
export const THEME_PREFERENCES: readonly ThemePreference[] = [
  "system",
  "light",
  "dark",
];

/** OS がダークかを問う media query */
export const DARK_SCHEME_QUERY = "(prefers-color-scheme: dark)";

/**
 * 同じタブの中で設定が変わったことを知らせるイベント名
 *
 * `storage` イベントは書き込んだタブ自身には届かないため、setter が
 * `window` へこの名前のイベントを投げ、購読側（`useThemePreference`）が拾う。
 */
export const THEME_CHANGE_EVENT = "mahjong-scoring:theme-change";

/**
 * 保存された文字列を設定に読み替える。知らない値・欠落は既定（`system`）
 */
export function parseThemePreference(
  value: string | null | undefined,
): ThemePreference {
  return value === "light" || value === "dark" || value === "system"
    ? value
    : DEFAULT_THEME_PREFERENCE;
}

/**
 * 設定と OS の状態から、付ける配色を決める
 *
 * @param preference - 利用者の設定
 * @param systemPrefersDark - OS がダークか（`prefers-color-scheme: dark`）
 */
export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): ResolvedTheme {
  if (preference === "system") return systemPrefersDark ? "dark" : "light";
  return preference;
}

/**
 * localStorage から設定を読む。読めない環境（サーバー・保存が禁止された
 * ブラウザ）では既定を返す
 */
export function readThemePreference(): ThemePreference {
  try {
    return parseThemePreference(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_THEME_PREFERENCE;
  }
}

/** OS がダークか。`matchMedia` が無い環境では `false` */
function isSystemDark(): boolean {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia(DARK_SCHEME_QUERY).matches
  );
}

/**
 * 設定を `<html data-theme>` に反映する（ブラウザでのみ呼ぶ）
 */
export function applyThemePreference(preference: ThemePreference): void {
  document.documentElement.dataset.theme = resolveTheme(
    preference,
    isSystemDark(),
  );
}

/**
 * 描画前に `<html data-theme>` を付けるインラインスクリプトの本文
 *
 * {@link readThemePreference} + {@link applyThemePreference} と同じ判定を、
 * バンドルを待たずに `<head>` で走らせるために素の ES5 で書いたもの。
 * 判定を変えるときは両方を直す（テストが両者の一致を確かめる）。
 * 例外（localStorage の禁止等）は握りつぶし、属性の無いライトで描く。
 */
export const THEME_INIT_SCRIPT = `try{var p=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});var d=p==="dark"||(p!=="light"&&matchMedia(${JSON.stringify(
  DARK_SCHEME_QUERY,
)}).matches);document.documentElement.dataset.theme=d?"dark":"light"}catch(e){}`;
