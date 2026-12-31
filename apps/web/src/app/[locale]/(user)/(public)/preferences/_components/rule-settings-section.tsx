"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { HelpIconButton } from "@/app/[locale]/(user)/_components/help-icon-button";
import { SanmaRulesModal } from "@/app/[locale]/(user)/_components/sanma-rules-modal";
import {
  SettingsCard,
  SettingToggleRow,
} from "@/app/[locale]/(user)/_components/setting-toggle-row";
import { ToggleGroup } from "@/app/[locale]/(user)/_components/toggle-group";
import { useRuleSettingsStore } from "@/app/_hooks/use-rule-settings-store";
import { useTableModeStore } from "@/app/_hooks/use-table-mode";
import { useTableFormatOptions } from "@mahjong-scoring/features/sanma/use-table-format-options";
import { PREFERENCE_ANCHORS } from "@mahjong-scoring/features/settings/preference-anchors";
import {
  RULE_SETTING_ANCHORS,
  RULE_SETTING_TOGGLES,
} from "@mahjong-scoring/features/settings/rule-setting-toggles";

/**
 * ルール設定セクション
 *
 * 端末ローカルに保存される麻雀ルールの差分設定を切り替える。「三麻で使うルール」と
 * 「四麻で使うルール」に分けて、今のモードによらず両方を並べる。モードで片方を隠すと、
 * 点数表の中で四麻と三麻を見比べる人が、もう片方の表が使うルールを確かめられない。
 *
 * - 三麻 — 天鳳 / 雀魂の 2 択。連風牌の符・切り上げ満貫・役満の扱いは、選んだルールが
 *   まとめて決める
 * - 四麻 — 連風牌（場風＝自風）の雀頭符の扱い、切り上げ満貫の採否、ダブル役満（四暗刻
 *   単騎・大四喜・国士十三面・純正九蓮）と複合役満の合算の採否。三麻では使わない
 *
 * 四麻と三麻の切り替えはここに置かない（切り替えはホームの 1 か所だけ）。
 */
export function RuleSettingsSection() {
  const t = useTranslations("settings");
  const settings = useRuleSettingsStore();

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <RuleGroupTitle>{t("sanmaRulesTitle")}</RuleGroupTitle>
        <SettingsCard>
          <SanmaRuleRow />
        </SettingsCard>
      </div>

      <div className="space-y-2">
        <RuleGroupTitle>{t("yonmaRulesTitle")}</RuleGroupTitle>
        <SettingsCard>
          {/*
            例: settings.kiriageManganTitle / settings.kiriageManganDescription（完成形のキーで
            grep したときにここへ着地させるための例）。messageKey は field と違うことがある
            （`renfonpaiAs4Fu` → `renfonpai`）。更新も `settings[setter]` で呼ぶので、
            `setKiriageMangan(` で grep してもこの呼び出し元には当たらない
          */}
          {RULE_SETTING_TOGGLES.map(({ field, setter, messageKey }) => (
            <SettingToggleRow
              key={field}
              id={RULE_SETTING_ANCHORS[field]}
              title={t(`${messageKey}Title`)}
              description={t(`${messageKey}Description`)}
              checked={settings[field]}
              onChange={settings[setter]}
            />
          ))}
        </SettingsCard>
      </div>
    </div>
  );
}

/** 節の中の小見出し（どちらの形式で使うルールか） */
function RuleGroupTitle({ children }: { readonly children: string }) {
  return <h3 className="text-sm font-bold text-surface-700">{children}</h3>;
}

/**
 * 三麻のルール（天鳳 / 雀魂）の行
 * 三麻のルール行
 *
 * 2 つのうちどちらかを選ぶ設定なので、オン / オフの `SettingToggleRow` ではなく
 * `ToggleGroup` を置く。「?」は四麻と違う所の説明を開く。
 */
function SanmaRuleRow() {
  const t = useTranslations("settings");
  const tCommon = useTranslations("common");
  const titleId = useId();
  const sanmaRule = useTableModeStore((s) => s.sanmaRule);
  const setSanmaRule = useTableModeStore((s) => s.setSanmaRule);
  const { sanmaRuleOptions } = useTableFormatOptions();
  const [showRules, setShowRules] = useState(false);

  return (
    // scroll-mt-* と target: は SettingToggleRow と同じ（アンカーの着地）
    <div
      id={PREFERENCE_ANCHORS.sanmaRule}
      className="flex scroll-mt-24 items-center justify-between gap-4 px-5 py-4 target:bg-brand-subtle"
    >
      <span>
        <span className="flex items-center gap-2 text-sm font-medium text-surface-900">
          <span id={titleId}>{tCommon("sanma.ruleLabel")}</span>
          <HelpIconButton
            onClick={() => setShowRules(true)}
            label={tCommon("sanma.help.open")}
          />
        </span>
        <span className="mt-0.5 block text-xs text-surface-500">
          {t("sanmaRuleDescription")}
        </span>
      </span>
      <div role="group" aria-labelledby={titleId} className="shrink-0">
        <ToggleGroup
          options={sanmaRuleOptions}
          selected={sanmaRule}
          onChange={setSanmaRule}
        />
      </div>
      <SanmaRulesModal isOpen={showRules} onClose={() => setShowRules(false)} />
    </div>
  );
}
