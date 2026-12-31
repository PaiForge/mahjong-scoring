import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import type { SanmaRuleId } from "@mahjong-scoring/core";
import { useTableFormatOptions } from "@mahjong-scoring/features/sanma/use-table-format-options";

import { HelpIconButton } from "../../../components/help-icon-button";
import { ToggleGroup } from "../../../components/toggle-group";
import { useTableModeStore } from "../../../hooks/use-table-mode";
import { themed } from "../../../lib/use-theme";
import { SanmaRulesSheet } from "../../../sanma/sanma-rules-sheet";
import { SettingCard } from "./setting-card";

/**
 * 三麻のルール（天鳳 / 雀魂）を選ぶ設定カード（web の `SanmaRuleCard`）
 * 三麻のルールカード
 *
 * 三麻のモードのときだけ出す。四麻と三麻の切り替えはここに置かない。値は設定画面の
 * 「三麻で使うルール」と同じもの（`useTableModeStore`）を読み書きする。注記で伝える
 * ことは web の同名の部品の TSDoc。
 */
export function SanmaRuleCard({
  sanmaRule,
}: {
  /** 今選んでいる三麻のルール（`useTableMode` が検証した値） */
  readonly sanmaRule: SanmaRuleId;
}) {
  const styles = useStyles();
  const t = useTranslations("agariScore");
  const tCommon = useTranslations("common");
  const setSanmaRule = useTableModeStore((s) => s.setSanmaRule);
  const { sanmaRuleOptions } = useTableFormatOptions();
  const [showRules, setShowRules] = useState(false);

  return (
    <SettingCard title={tCommon("tableFormat.title")}>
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
