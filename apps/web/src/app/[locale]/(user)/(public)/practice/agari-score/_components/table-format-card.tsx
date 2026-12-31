"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { resolveSanmaRuleId } from "@mahjong-scoring/core";
import { useTableFormatOptions } from "@mahjong-scoring/features/sanma/use-table-format-options";
import { HelpIconButton } from "@/app/[locale]/(user)/_components/help-icon-button";
import { SanmaRulesModal } from "@/app/[locale]/(user)/_components/sanma-rules-modal";
import { ToggleGroup } from "@/app/[locale]/(user)/_components/toggle-group";

import { SettingCard } from "../../_components/setting-card";
import type { useAgariScoreSettingsStore } from "../_hooks/use-agari-score-settings-store";

interface TableFormatCardProps {
  /** 設定の保存先（和了形の点数計算の設定ストア） */
  readonly settingsStore: typeof useAgariScoreSettingsStore;
}

/**
 * 対局の形式（四麻 / 三麻）と三麻のルールを選ぶ設定カード
 * 対局の形式カード
 *
 * 人数の切り替えを先に置き、三麻を選んだときだけ三麻のルール（天鳳 / 雀魂）の
 * 行と注記を出す。四麻のままの人には、三麻の項目を 1 つも読ませない。
 *
 * アプリ全体の設定（`/preferences`）ではなくこの練習の設定に置く。記録の残る
 * チャレンジや本日の問題は四麻のままなので、全体の切り替えにすると、効かない
 * 画面のほうが多くなる。ここなら、選んだ直後の「開始する」がその形式で始まる。
 *
 * 三麻のルールの行の「?」は、四麻と違う所の説明（`SanmaRulesModal`）を開く。
 * 注記は、三麻では端末のルール設定（連風牌・切り上げ満貫・役満）ではなく選んだ
 * ルールが採点を決めることを伝える（設定ページで切り上げ満貫を有効にした人が、
 * 三麻でも効くと思い込まないように）。
 */
export function TableFormatCard({ settingsStore }: TableFormatCardProps) {
  const t = useTranslations("agariScore");
  const tCommon = useTranslations("common");
  const tableFormat = settingsStore((s) => s.tableFormat);
  const setTableFormat = settingsStore((s) => s.setTableFormat);
  const savedSanmaRule = settingsStore((s) => s.sanmaRule);
  const setSanmaRule = settingsStore((s) => s.setSanmaRule);
  const { formatOptions, sanmaRuleOptions } = useTableFormatOptions();
  const [showRules, setShowRules] = useState(false);

  // 保存値は検証せずに届く。知らない形式は四麻、知らないルールは既定のルール
  const sanmaRule = resolveSanmaRuleId(tableFormat, savedSanmaRule);

  return (
    <SettingCard title={tCommon("tableFormat.title")}>
      <div className="flex items-center justify-between gap-3 px-2">
        <span className="text-sm font-bold text-surface-700">
          {tCommon("tableFormat.players")}
        </span>
        <ToggleGroup
          options={formatOptions}
          selected={sanmaRule === undefined ? "yonma" : "sanma"}
          onChange={setTableFormat}
        />
      </div>
      {sanmaRule !== undefined && (
        <>
          <div className="flex items-center justify-between gap-3 px-2">
            <span className="flex items-center gap-2 text-sm font-bold text-surface-700">
              {tCommon("sanma.ruleLabel")}
              <HelpIconButton
                onClick={() => setShowRules(true)}
                label={tCommon("sanma.help.open")}
              />
            </span>
            <ToggleGroup
              options={sanmaRuleOptions}
              selected={sanmaRule}
              onChange={setSanmaRule}
            />
          </div>
          <p className="px-2 text-xs text-surface-500">
            {t("setup.sanmaNote")}
          </p>
        </>
      )}
      <SanmaRulesModal isOpen={showRules} onClose={() => setShowRules(false)} />
    </SettingCard>
  );
}
