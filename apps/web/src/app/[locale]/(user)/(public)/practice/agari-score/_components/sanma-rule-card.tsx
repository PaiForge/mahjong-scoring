"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { SanmaRuleId } from "@mahjong-scoring/core";
import { useTableFormatOptions } from "@mahjong-scoring/features/sanma/use-table-format-options";

import { HelpIconButton } from "@/app/[locale]/(user)/_components/help-icon-button";
import { SanmaRulesModal } from "@/app/[locale]/(user)/_components/sanma-rules-modal";
import { ToggleGroup } from "@/app/[locale]/(user)/_components/toggle-group";
import { useTableModeStore } from "@/app/_hooks/use-table-mode";

import { SettingCard } from "../../_components/setting-card";

interface SanmaRuleCardProps {
  /** 今選んでいる三麻のルール（`useTableMode` が検証した値） */
  readonly sanmaRule: SanmaRuleId;
}

/**
 * 三麻のルール（天鳳 / 雀魂）を選ぶ設定カード
 * 三麻のルールカード
 *
 * 三麻のモードのときだけ出す。四麻の人には三麻の項目を 1 つも読ませない。
 * 四麻と三麻の切り替えはここに置かない（切り替えはホームの 1 か所だけ）。
 *
 * 値は設定ページの「三麻で使うルール」と同じもの（`useTableModeStore`）を読み書きする。
 * 点数の数え方が変わるので、始める前にここで見えて変えられるようにしておく。
 *
 * 「?」は、四麻と違う所の説明（`SanmaRulesModal`）を開く。注記は、三麻では端末の
 * ルール設定（連風牌・切り上げ満貫・役満）ではなく選んだルールが採点を決めることを
 * 伝える（設定ページで切り上げ満貫を有効にした人が、三麻でも効くと思い込まないように）。
 */
export function SanmaRuleCard({ sanmaRule }: SanmaRuleCardProps) {
  const t = useTranslations("agariScore");
  const tCommon = useTranslations("common");
  const setSanmaRule = useTableModeStore((s) => s.setSanmaRule);
  const { sanmaRuleOptions } = useTableFormatOptions();
  const [showRules, setShowRules] = useState(false);

  return (
    <SettingCard title={tCommon("tableFormat.title")}>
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
      <p className="px-2 text-xs text-surface-500">{t("setup.sanmaNote")}</p>
      <SanmaRulesModal isOpen={showRules} onClose={() => setShowRules(false)} />
    </SettingCard>
  );
}
