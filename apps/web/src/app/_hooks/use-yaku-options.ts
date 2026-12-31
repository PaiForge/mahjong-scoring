"use client";

import type { SanmaRuleId } from "@mahjong-scoring/core";
import {
  useYakuOptions as useYakuOptionsFor,
  type YakuOption,
} from "@mahjong-scoring/features/yaku/use-yaku-options";
import { useYakuOrder } from "./use-yaku-order-store";

/**
 * 役の選択肢をユーザーの並び順で返すフック
 * 役選択肢取得
 *
 * 共有の `useYakuOptions` に web の役の並び設定ストアを渡す。
 *
 * @param sanmaRule 三麻で出題するルール（成立しない役を除く）。四麻は undefined
 */
export function useYakuOptions(
  sanmaRule: SanmaRuleId | undefined,
): readonly YakuOption[] {
  return useYakuOptionsFor(useYakuOrder(), sanmaRule);
}
