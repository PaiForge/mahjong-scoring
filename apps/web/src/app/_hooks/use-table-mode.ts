"use client";

import {
  DEFAULT_SANMA_RULE_ID,
  DEFAULT_TABLE_FORMAT,
} from "@mahjong-scoring/core";
import {
  resolveTableMode,
  type TableMode,
} from "@mahjong-scoring/features/sanma/table-mode";
import { createTableModeStore } from "@mahjong-scoring/features/settings/use-table-mode-store";

import { useAuth } from "@/app/_contexts/auth-context";

import { WEB_SETTINGS_STORE_OPTIONS } from "./settings-store-options";
import { useHydrated } from "./use-hydrated";

/**
 * 対局の形式のモードのストア（web・localStorage に永続化）
 *
 * 書き込む画面（ホームの切り替え・設定の三麻のルール）だけが直接使う。今のモードを
 * 読む画面は {@link useTableMode} を通す。
 */
export const useTableModeStore = createTableModeStore(
  WEB_SETTINGS_STORE_OPTIONS,
);

/**
 * 今の対局の形式（四麻 / 三麻）を読むフック
 * 対局の形式フック
 *
 * サーバーの HTML とハイドレーション中は常に四麻を返す。静的ページは誰にでも同じ
 * HTML を配るので、クローラーと未ログインの人には四麻の画面が届き、三麻の人の画面は
 * ハイドレーション後に切り替わる。
 *
 * ログインしているかが分かるまで（`isLoading`）は保存値を信じる。三麻を保存しているのは
 * ほぼ会員なので、確かめ終わるまで四麻で待つと、開くたびに四麻の画面が挟まる。
 */
export function useTableMode(): TableMode {
  const tableFormat = useHydrated(
    useTableModeStore((s) => s.tableFormat),
    DEFAULT_TABLE_FORMAT,
  );
  const sanmaRule = useHydrated(
    useTableModeStore((s) => s.sanmaRule),
    DEFAULT_SANMA_RULE_ID,
  );
  const { user, isLoading } = useAuth();
  return resolveTableMode({ tableFormat, sanmaRule }, isLoading || !!user);
}
