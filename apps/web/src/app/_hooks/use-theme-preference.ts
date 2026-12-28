"use client";

import { useCallback, useSyncExternalStore } from "react";

import {
  applyThemePreference,
  DEFAULT_THEME_PREFERENCE,
  readThemePreference,
  THEME_CHANGE_EVENT,
  THEME_STORAGE_KEY,
  type ThemePreference,
} from "@/app/_lib/theme-preference";
import { safeLocalStorage } from "@/lib/safe-storage";

/** 他のタブでの変更（`storage`）と同じタブでの変更（自前のイベント）を購読する */
function subscribe(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    // key が null なのは localStorage.clear()
    if (event.key === THEME_STORAGE_KEY || event.key === null) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(THEME_CHANGE_EVENT, onChange);
  };
}

const getServerSnapshot = (): ThemePreference => DEFAULT_THEME_PREFERENCE;

/**
 * 配色の設定を読み書きするフック
 * 配色設定フック
 *
 * 返すのは `[設定, 設定を変える関数]`。変える関数は localStorage への保存と
 * `<html data-theme>` の付け直しまで行い、同じタブの他の購読者にも知らせる。
 *
 * サーバーとハイドレーション中は `system` を返す（`useSyncExternalStore` の
 * サーバー用スナップショット）。保存値はハイドレーション後に反映されるので、
 * 初期 HTML とずれない。配色そのものは描画前のスクリプトが付けているため、
 * この値が `system` の間も画面は保存どおりの配色で出る。
 */
export function useThemePreference(): readonly [
  ThemePreference,
  (next: ThemePreference) => void,
] {
  const preference = useSyncExternalStore(
    subscribe,
    readThemePreference,
    getServerSnapshot,
  );

  const setPreference = useCallback((next: ThemePreference) => {
    // 保存が禁止された環境でも、このページの表示だけは切り替える
    safeLocalStorage.setItem(THEME_STORAGE_KEY, next);
    applyThemePreference(next);
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  }, []);

  return [preference, setPreference] as const;
}
