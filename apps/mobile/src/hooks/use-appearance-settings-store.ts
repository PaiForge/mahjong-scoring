import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { MOBILE_SETTINGS_STORE_OPTIONS } from "./settings-store-options";

/**
 * 利用者が選ぶ外観。`system` は OS の設定に従う（web の `ThemePreference` と同じ 3 値）
 */
export type AppearancePreference = "system" | "light" | "dark";

/** 選べる外観（設定画面の並び順。web の `THEME_PREFERENCES` と同じ） */
export const APPEARANCE_PREFERENCES: readonly AppearancePreference[] = [
  "system",
  "light",
  "dark",
];

/** 保存が無い・読めない・知らない値のときの外観 */
export const DEFAULT_APPEARANCE_PREFERENCE: AppearancePreference = "system";

/** 外観の設定ストアの状態と更新関数 */
export interface AppearanceSettingsState {
  appearance: AppearancePreference;
  setAppearance: (appearance: AppearancePreference) => void;
}

/**
 * 保存された値を外観の設定に読み替える。知らない値・欠落は既定（`system`）
 */
export function parseAppearancePreference(
  value: unknown,
): AppearancePreference {
  return value === "light" || value === "dark" || value === "system"
    ? value
    : DEFAULT_APPEARANCE_PREFERENCE;
}

/**
 * 外観の設定ストア（モバイル・AsyncStorage に永続化）
 * 外観設定ストア
 *
 * 「システムに合わせる / ライト / ダーク」の 1 値だけを持つ。端末ごとの設定で、
 * サーバーには送らない（web も localStorage で端末ごと）。web は描画前のインライン
 * スクリプトが素の文字列で読むために専用の鍵を持つが、アプリにその制約は無いので
 * ほかの設定と同じ zustand の永続化にする。web と共有する表示設定ストア
 * （`packages/features`）には入れない — web は別の鍵で持っており、共有すると
 * 片方にしか無い値をストアに抱えることになる。
 *
 * 選んだ値を OS の部品ごと効かせるのは `lib/appearance.ts` の
 * `useAppearancePreferenceSync()`（ルートレイアウトで呼ぶ）。
 *
 * 保存値の読み込みは起動時に始まり、終わるまでは既定（OS に従う）のまま。
 * 読み込みに失敗したときも既定のまま進む。
 */
export const useAppearanceSettingsStore = create<AppearanceSettingsState>()(
  persist(
    (set) => ({
      appearance: DEFAULT_APPEARANCE_PREFERENCE,
      setAppearance: (appearance) => set({ appearance }),
    }),
    {
      name: "mahjong-appearance-settings",
      storage: createJSONStorage(MOBILE_SETTINGS_STORE_OPTIONS.storage),
      partialize: (state) => ({ appearance: state.appearance }),
      // 壊れた保存値で外観が決まらなくならないよう、読み込んだ値を検める
      merge: (persisted, current) => ({
        ...current,
        appearance: parseAppearancePreference(
          typeof persisted === "object" &&
            persisted !== null &&
            "appearance" in persisted
            ? persisted.appearance
            : undefined,
        ),
      }),
    },
  ),
);
