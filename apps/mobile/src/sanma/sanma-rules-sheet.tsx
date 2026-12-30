import { StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import { SANMA_HELP_ITEMS } from "@mahjong-scoring/features/sanma/help-items";

import { InfoModal } from "../components/info-modal";
import { themed } from "../lib/use-theme";

/**
 * 三麻のルールの説明（web の `SanmaRulesModal`）
 * 三麻ルール説明シート
 *
 * 四麻と違う所（ツモ損・抜きドラ・使う牌・符と満貫・役満）を項目ごとに並べる。
 * 練習の設定の「?」と点数早見表の下端のリンクから開く。項目の並びと文言は
 * web と共有する（`SANMA_HELP_ITEMS`・辞書 `common.sanma.help`）。冒頭の
 * 「各サービスが公式に示したものではない」の理由は web の同名の部品の TSDoc。
 */
export function SanmaRulesSheet({
  isOpen,
  onClose,
}: {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}) {
  const styles = useStyles();
  const t = useTranslations("common");
  return (
    <InfoModal
      isOpen={isOpen}
      onClose={onClose}
      title={t("sanma.help.title")}
      closeLabel={t("close")}
    >
      <View style={styles.body}>
        <Text style={styles.text}>{t("sanma.help.intro")}</Text>
        {SANMA_HELP_ITEMS.map((item) => (
          <View key={item}>
            {/* 完成形のキーの例: common.sanma.help.items.tsumoLoss.title */}
            <Text style={styles.heading}>
              {t(`sanma.help.items.${item}.title`)}
            </Text>
            <Text style={styles.text}>
              {t(`sanma.help.items.${item}.body`)}
            </Text>
          </View>
        ))}
        <Text style={styles.note}>{t("sanma.help.settingsNote")}</Text>
      </View>
    </InfoModal>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    body: {
      gap: 14,
    },
    heading: {
      fontSize: 15,
      lineHeight: 24,
      fontWeight: "700",
      color: colors.surface900,
    },
    text: {
      fontSize: 15,
      lineHeight: 24,
      color: colors.surface700,
    },
    note: {
      fontSize: 12,
      lineHeight: 18,
      color: colors.surface500,
    },
  }),
);
