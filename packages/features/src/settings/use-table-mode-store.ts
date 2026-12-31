import {
  DEFAULT_SANMA_RULE_ID,
  DEFAULT_TABLE_FORMAT,
  type SanmaRuleId,
  type TableFormat,
} from "@mahjong-scoring/core";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { SettingsStoreOptions } from "./settings-store-options";

/** 対局の形式のモードストアの状態と更新関数 */
export interface TableModeState {
  /** アプリ全体の対局の形式（四麻 / 三麻）。既定は四麻 */
  tableFormat: TableFormat;
  setTableFormat: (format: TableFormat) => void;
  /**
   * 三麻で採点に使うルール
   *
   * 四麻に戻しても消さない（三麻に戻したとき、前に選んだルールで始まる）
   */
  sanmaRule: SanmaRuleId;
  setSanmaRule: (rule: SanmaRuleId) => void;
}

/**
 * アプリ全体の対局の形式と三麻のルールを持つストアを作る（端末ローカル永続化）
 * 対局の形式モードストア生成
 *
 * 形式はホームの切り替え、ルールは設定の「麻雀ルール」で変える。ルールは頻繁に
 * 変えるものではなく、四麻のルール設定と並べて見比べられる所に置く。
 *
 * 画面はこのストアを直接読まず、各アプリの `useTableMode()` を通す。保存値の検証と
 * 「切り替えは会員だけ」の判定（`resolveTableMode`）を通さないと、ログアウトした人が
 * 三麻のまま戻せなくなる。
 *
 * 以前は和了形の点数計算の設定ストアが形式とルールを持っていた。保存名が違うので
 * 引き継がず、そこで三麻を選んでいた人は四麻から始まる（保存値の移行を持たない
 * 方針。`SettingsStoreOptions`）。
 *
 * アプリごとに 1 回だけ呼び、戻り値を共有すること。
 *
 * @param options 保存先（保存名は `mahjong-table-mode` 固定）
 */
export function createTableModeStore({ storage }: SettingsStoreOptions) {
  return create<TableModeState>()(
    persist(
      (set) => ({
        tableFormat: DEFAULT_TABLE_FORMAT,
        setTableFormat: (tableFormat) => set({ tableFormat }),
        sanmaRule: DEFAULT_SANMA_RULE_ID,
        setSanmaRule: (sanmaRule) => set({ sanmaRule }),
      }),
      {
        name: "mahjong-table-mode",
        storage: createJSONStorage(storage),
      },
    ),
  );
}
