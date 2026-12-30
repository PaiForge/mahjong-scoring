import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import { resolveSanmaRuleId } from "@mahjong-scoring/core";
import { useTableFormatOptions } from "@mahjong-scoring/features/sanma/use-table-format-options";

import { HelpIconButton } from "../../../components/help-icon-button";
import { ToggleGroup } from "../../../components/toggle-group";
import type { ScoreSettingsStoreHook } from "../../../hooks/use-score-settings-store";
import { themed } from "../../../lib/use-theme";
import { SanmaRulesSheet } from "../../../sanma/sanma-rules-sheet";
import { SettingCard } from "./setting-card";

/**
 * 対局の形式（四麻 / 三麻）と三麻のルールを選ぶ設定カード（web の `TableFormatCard`）
 * 対局の形式カード
 *
 * 人数の切り替えを先に置き、三麻を選んだときだけ三麻のルール（天鳳 / 雀魂）の
 * 行と注記を出す。この練習の設定に置く理由・注記で伝えることは web の同名の
 * 部品の TSDoc。
 */
export function TableFormatCard({
  settingsStore: useSettingsStore,
}: {
  /** 設定の保存先（和了形の点数計算の設定ストア） */
  readonly settingsStore: ScoreSettingsStoreHook;
}) {
  const styles = useStyles();
  const t = useTranslations("agariScore");
  const tCommon = useTranslations("common");
  const tableFormat = useSettingsStore((s) => s.tableFormat);
  const setTableFormat = useSettingsStore((s) => s.setTableFormat);
  const savedSanmaRule = useSettingsStore((s) => s.sanmaRule);
  const setSanmaRule = useSettingsStore((s) => s.setSanmaRule);
  const { formatOptions, sanmaRuleOptions } = useTableFormatOptions();
  const [showRules, setShowRules] = useState(false);

  // 保存値は検証せずに届く。知らない形式は四麻、知らないルールは既定のルール
  const sanmaRule = resolveSanmaRuleId(tableFormat, savedSanmaRule);

  return (
    <SettingCard title={tCommon("tableFormat.title")}>
      <View style={styles.row}>
        <Text style={styles.label}>{tCommon("tableFormat.players")}</Text>
        <ToggleGroup
          groups={[formatOptions]}
          selected={sanmaRule === undefined ? "yonma" : "sanma"}
          onSelect={setTableFormat}
          accessibilityLabel={tCommon("tableFormat.players")}
          testID="setup-table-format"
        />
      </View>
      {sanmaRule !== undefined && (
        <>
          <View style={styles.row}>
            <View style={styles.labelGroup}>
              <Text style={styles.label}>{tCommon("sanma.ruleLabel")}</Text>
              <HelpIconButton
                onPress={() => setShowRules(true)}
                label={tCommon("sanma.help.open")}
              />
            </View>
            <ToggleGroup
              groups={[sanmaRuleOptions]}
              selected={sanmaRule}
              onSelect={setSanmaRule}
              accessibilityLabel={tCommon("sanma.ruleLabel")}
              testID="setup-sanma-rule"
            />
          </View>
          <Text style={styles.note}>{t("setup.sanmaNote")}</Text>
        </>
      )}
      <SanmaRulesSheet isOpen={showRules} onClose={() => setShowRules(false)} />
    </SettingCard>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
      paddingHorizontal: 4,
    },
    labelGroup: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    label: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.surface700,
    },
    note: {
      paddingHorizontal: 4,
      fontSize: 12,
      lineHeight: 18,
      color: colors.surface500,
    },
  }),
);
