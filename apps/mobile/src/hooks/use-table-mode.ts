import { useMemo } from "react";
import {
  resolveTableMode,
  type TableMode,
} from "@mahjong-scoring/features/sanma/table-mode";
import { createTableModeStore } from "@mahjong-scoring/features/settings/use-table-mode-store";

import { useAuth } from "../auth/use-auth";
import { MOBILE_SETTINGS_STORE_OPTIONS } from "./settings-store-options";

/**
 * 対局の形式のモードのストア（モバイル・AsyncStorage に永続化）
 *
 * 書き込む画面（ホームの切り替え・「三麻」の札のシート・設定の三麻のルール）だけが
 * 直接使う。今のモードを読む画面は {@link useTableMode} を通す。
 */
export const useTableModeStore = createTableModeStore(
  MOBILE_SETTINGS_STORE_OPTIONS,
);

/**
 * 今の対局の形式（四麻 / 三麻）を読むフック（web の同名のフック）
 * 対局の形式フック
 *
 * 切り替えは会員だけの機能なので、ゲストは保存値によらず四麻。ログインの状態を
 * 読み終えるまでは保存値を信じる — 三麻を保存しているのはほぼ会員なので、四麻で
 * 待つと起動のたびに四麻の画面が挟まる。
 */
export function useTableMode(): TableMode {
  const tableFormat = useTableModeStore((s) => s.tableFormat);
  const sanmaRule = useTableModeStore((s) => s.sanmaRule);
  const { status } = useAuth();
  const canSwitch = status === "loading" || status === "signedIn";
  return useMemo(
    () => resolveTableMode({ tableFormat, sanmaRule }, canSwitch),
    [tableFormat, sanmaRule, canSwitch],
  );
}
