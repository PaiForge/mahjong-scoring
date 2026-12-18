"use client";

import { useEffect } from "react";

import {
  applyThemePreference,
  DARK_SCHEME_QUERY,
  readThemePreference,
  THEME_STORAGE_KEY,
} from "@/app/_lib/theme-preference";

/**
 * 表示中に変わった配色を `<html data-theme>` に付け直す
 * 配色の追従
 *
 * 描画前のスクリプト（`ThemeScript`）は読み込み時に 1 回だけ走る。その後の
 * 変化のうち、次の 2 つをここで拾う。何も描画しない。
 *
 * - OS の配色の切り替え（`matchMedia` の `change`）— 設定が `system` の間だけ
 *   結果が変わる（`light` / `dark` なら付け直しても同じ値）
 * - 他のタブでの設定の変更（`storage`）
 *
 * 判定は毎回 localStorage を読み直す。`useThemePreference` の値を使わないのは、
 * ハイドレーション中のその値が既定の `system` で、それを当てると保存どおりの
 * 配色が一瞬 OS の配色に戻るため。
 */
export function ThemeWatcher(): null {
  useEffect(() => {
    const sync = () => applyThemePreference(readThemePreference());
    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY || event.key === null) sync();
    };

    // スクリプトが走らなかった場合（読み込みの失敗等）の取りこぼしを埋める
    sync();

    const media =
      typeof window.matchMedia === "function"
        ? window.matchMedia(DARK_SCHEME_QUERY)
        : null;
    media?.addEventListener("change", sync);
    window.addEventListener("storage", onStorage);
    return () => {
      media?.removeEventListener("change", sync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return null;
}
