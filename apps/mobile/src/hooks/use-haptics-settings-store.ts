import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { MOBILE_SETTINGS_STORE_OPTIONS } from "./settings-store-options";

/** 振動の設定ストアの状態と更新関数 */
export interface HapticsSettingsState {
  /** アプリの振動（触覚フィードバック）を出すか */
  hapticsEnabled: boolean;
  setHapticsEnabled: (enabled: boolean) => void;
}

/**
 * 振動は出すのが既定。
 *
 * 振動は画面の色の変化を補うもので、止めても同じことが画面で分かる。
 * 要らない人が自分で止める、という向きにしてある。
 */
export const DEFAULT_HAPTICS_ENABLED = true;

/**
 * 振動の設定ストア（モバイル・AsyncStorage に永続化）
 * 振動設定ストア
 *
 * アプリのすべての振動を止めるスイッチを 1 つだけ持つ。出来事の種類ごとの
 * スイッチは作らない — どの出来事がどの振動かの対応を利用者に管理させることになる。
 * OS にも触覚の設定があるが、それはこのアプリだけを止める手段にならないので、
 * アプリの設定として持つ。
 *
 * web に振動は無いので、ほかの設定ストアと違って `packages/features` に置かず、
 * アプリだけが持つ。
 *
 * 振動を出す側（`lib/haptics.ts`）は描画の外から `getState()` で同期的に読む。
 * 保存値の読み込みは起動時に始まり、終わるまでは既定（出す）のまま。読み込みに
 * 失敗したときも既定のまま進む。
 */
export const useHapticsSettingsStore = create<HapticsSettingsState>()(
  persist(
    (set) => ({
      hapticsEnabled: DEFAULT_HAPTICS_ENABLED,
      setHapticsEnabled: (hapticsEnabled) => set({ hapticsEnabled }),
    }),
    {
      name: "mahjong-haptics-settings",
      storage: createJSONStorage(MOBILE_SETTINGS_STORE_OPTIONS.storage),
    },
  ),
);

/**
 * 振動を出す設定かの判定フック（設定画面のスイッチ用）
 * 振動有効の判定
 */
export function useHapticsEnabled(): boolean {
  return useHapticsSettingsStore((s) => s.hapticsEnabled);
}
