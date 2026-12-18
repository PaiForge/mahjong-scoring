import { THEME_INIT_SCRIPT } from "@/app/_lib/theme-preference";

/**
 * 描画前に `<html data-theme>` を付けるインラインスクリプト
 * 配色の初期化スクリプト
 *
 * ユーザー向けのルートレイアウトの `<head>` に置く。本文を描く前に同期で走り、
 * 保存された配色（無ければ OS の設定）を属性に付けるので、ダークの利用者にも
 * ライトの一瞬のちらつきが出ない。属性はサーバーの HTML に無くクライアントで
 * 増えるため、`<html>` に `suppressHydrationWarning` が要る。
 *
 * 判定の本文と理由は `THEME_INIT_SCRIPT`（`_lib/theme-preference.ts`）。
 */
export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />;
}
