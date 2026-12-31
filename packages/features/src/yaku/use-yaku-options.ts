"use client";

import { useCallback, useMemo } from "react";
import { useTranslations } from "use-intl";
import { filterYakuForTable, type SanmaRuleId } from "@mahjong-scoring/core";

import { yakuLabel } from "./yaku-labels";

/** 役の選択肢 1 件 */
export interface YakuOption {
  readonly value: string;
  readonly label: string;
}

/**
 * 役名を表示名に変換する関数を返すフック
 * 役表示名取得
 *
 * 選択肢・チップ・設定の並び替えが同じ表示名を出すため、変換をここに寄せる。
 * 同じ役が画面ごとに違う名前で出ないようにするのが目的。変換の本体は純粋関数の
 * {@link yakuLabel}（サーバーコンポーネントはそちらを直接呼ぶ）。
 *
 * 辞書は use-intl から読む。web の next-intl の `useTranslations` は
 * use-intl のものを包んだだけで、`NextIntlClientProvider` も use-intl の
 * Provider なので、web とモバイルのどちらの Provider の下でも同じに動く。
 */
export function useYakuLabel(): (yakuName: string) => string {
  const tYaku = useTranslations("agariScore.yaku");

  return useCallback((yakuName: string) => yakuLabel(yakuName, tYaku), [tYaku]);
}

/**
 * 役の選択肢を与えた並び順で返すフック
 * 役選択肢取得
 *
 * 役の選択練習と点数計算練習が同じ並び・同じ表示名の選択肢を出すため、
 * 表示名の解決をここに寄せる。並びはアプリの役の並び設定ストア
 * （`createYakuOrderStore` の `useYakuOrder`）から渡す。
 *
 * 三麻では成立しない役（三色同順・役牌 北）を除く。並びの保存は四麻と共通の
 * ままで、並べ替えの設定画面はすべての役を出す。
 *
 * @param yakuOrder ユーザーの役の並び
 * @param sanmaRule 三麻で出題するルール。四麻は undefined
 */
export function useYakuOptions(
  yakuOrder: readonly string[],
  sanmaRule: SanmaRuleId | undefined,
): readonly YakuOption[] {
  const labelOf = useYakuLabel();

  return useMemo(
    () =>
      filterYakuForTable(yakuOrder, sanmaRule).map((yaku) => ({
        value: yaku,
        label: labelOf(yaku),
      })),
    [labelOf, yakuOrder, sanmaRule],
  );
}
