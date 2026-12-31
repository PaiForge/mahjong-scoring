import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import { useTableFormatOptions } from "@mahjong-scoring/features/sanma/use-table-format-options";
import { PREFERENCE_ANCHORS } from "@mahjong-scoring/features/settings/preference-anchors";
import {
  RULE_SETTING_ANCHORS,
  RULE_SETTING_TOGGLES,
} from "@mahjong-scoring/features/settings/rule-setting-toggles";

import { HelpIconButton } from "../components/help-icon-button";
import {
  SettingChoiceRow,
  SettingsCard,
  SettingToggleRow,
} from "../components/setting-toggle-row";
import { useRuleSettingsStore } from "../hooks/use-rule-settings-store";
import { useTableModeStore } from "../hooks/use-table-mode";
import { themed } from "../lib/use-theme";
import { SanmaRulesSheet } from "../sanma/sanma-rules-sheet";

/**
 * ルール設定セクション
 *
 * 端末ローカルに保存される麻雀ルールの差分設定を切り替える（web の
 * `RuleSettingsSection`）。「三麻で使うルール」（天鳳 / 雀魂）と「四麻で使うルール」
 * （連風牌（場風＝自風）の雀頭符の扱い、切り上げ満貫の採否、ダブル役満（四暗刻単騎・
 * 大四喜・国士十三面・純正九蓮）と複合役満の合算の採否）に分け、今のモードによらず
 * 両方を並べる（理由は web の同名の部品の TSDoc）。
 */
export function RuleSettingsSection() {
  const styles = useStyles();
  const t = useTranslations("settings");
  const settings = useRuleSettingsStore();

  return (
    <View style={styles.groups}>
      <View style={styles.group}>
        <Text style={styles.groupTitle}>{t("sanmaRulesTitle")}</Text>
        <SettingsCard>
          <SanmaRuleRow />
        </SettingsCard>
      </View>

      <View style={styles.group}>
        <Text style={styles.groupTitle}>{t("yonmaRulesTitle")}</Text>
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
              title={t(`${messageKey}Title`)}
              description={t(`${messageKey}Description`)}
              checked={settings[field]}
              onChange={settings[setter]}
              anchor={RULE_SETTING_ANCHORS[field]}
            />
          ))}
        </SettingsCard>
      </View>
    </View>
  );
}

/** 三麻のルール（天鳳 / 雀魂）の行。「?」は四麻と違う所の説明を開く */
function SanmaRuleRow() {
  const t = useTranslations("settings");
  const tCommon = useTranslations("common");
  const sanmaRule = useTableModeStore((s) => s.sanmaRule);
  const setSanmaRule = useTableModeStore((s) => s.setSanmaRule);
  const { sanmaRuleOptions } = useTableFormatOptions();
  const [showRules, setShowRules] = useState(false);
  return (
    <>
      <SettingChoiceRow
        title={tCommon("sanma.ruleLabel")}
        titleAction={
          <HelpIconButton
            onPress={() => setShowRules(true)}
            label={tCommon("sanma.help.open")}
          />
        }
        description={t("sanmaRuleDescription")}
        options={sanmaRuleOptions}
        selected={sanmaRule}
        onSelect={setSanmaRule}
        testID="sanma-rule"
        anchor={PREFERENCE_ANCHORS.sanmaRule}
      />
      <SanmaRulesSheet isOpen={showRules} onClose={() => setShowRules(false)} />
    </>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    groups: {
      gap: 24,
    },
    group: {
      gap: 8,
    },
    groupTitle: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.surface700,
    },
  }),
);
