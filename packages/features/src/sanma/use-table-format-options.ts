"use client";

import { useMemo } from "react";
import { useTranslations } from "use-intl";
import {
  SANMA_RULE_IDS,
  TABLE_FORMATS,
  type SanmaRuleId,
  type TableFormat,
} from "@mahjong-scoring/core";

/** 切り替えの選択肢 1 つ（値と辞書から引いた文言） */
interface Option<T extends string> {
  readonly value: T;
  readonly label: string;
}

/** 対局の形式の選択肢 1 つ */
interface FormatOption extends Option<TableFormat> {
  /**
   * 幅の限られた場所（アプリのヘッダー）に出す短い文言。日本語は `label` と同じで、
   * 英語だけ短い（4-player → 4P）。読み上げには `label` を渡す
   */
  readonly shortLabel: string;
}

/**
 * 対局の形式（四麻 / 三麻）と三麻のルールの切り替えの選択肢
 * 対局の形式の選択肢
 */
export interface TableFormatOptions {
  readonly formatOptions: readonly FormatOption[];
  readonly sanmaRuleOptions: readonly Option<SanmaRuleId>[];
}

/**
 * 対局の形式と三麻のルールの切り替えの選択肢を辞書（`common`）から組む
 * 対局の形式の選択肢フック
 *
 * 練習の設定画面と点数早見表、web とアプリが、同じ並び・同じ文言で切り替えを
 * 出す。並びは core の一覧（`TABLE_FORMATS`・`SANMA_RULE_IDS`）の順で、ルールを
 * 足すと選択肢も増える（辞書に `common.sanma.rules.<名前>` が要る。完成形の
 * キーの例: `common.tableFormat.sanma`・`common.tableFormat.short.sanma`・
 * `common.sanma.rules.mahjongSoul`）。
 */
export function useTableFormatOptions(): TableFormatOptions {
  const t = useTranslations("common");
  return useMemo(
    () => ({
      formatOptions: TABLE_FORMATS.map((value) => ({
        value,
        label: t(`tableFormat.${value}`),
        shortLabel: t(`tableFormat.short.${value}`),
      })),
      sanmaRuleOptions: SANMA_RULE_IDS.map((value) => ({
        value,
        label: t(`sanma.rules.${value}`),
      })),
    }),
    [t],
  );
}
