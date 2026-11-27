"use client";

import { useTranslations } from "next-intl";
import {
  SettingsCard,
  SettingToggleRow,
} from "@/app/[locale]/(user)/_components/setting-toggle-row";
import { useRuleSettingsStore } from "@/app/_hooks/use-rule-settings-store";
import {
  RULE_SETTING_ANCHORS,
  RULE_SETTING_TOGGLES,
} from "@mahjong-scoring/features/settings/rule-setting-toggles";

/**
 * ルール設定セクション
 *
 * 端末ローカルに保存される麻雀ルールの差分設定を切り替える。
 * 連風牌（場風＝自風）の雀頭符の扱い、切り上げ満貫の採否、
 * ダブル役満（四暗刻単騎・大四喜・国士十三面・純正九蓮）と
 * 複合役満の合算の採否を持つ。
 */
export function RuleSettingsSection() {
  const t = useTranslations("settings");
  const settings = useRuleSettingsStore();

  return (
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
  );
}
