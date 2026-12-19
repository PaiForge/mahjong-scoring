import { StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import { yakuLabel } from "@mahjong-scoring/features/yaku/yaku-labels";
import { yakuHanStateLabel } from "@mahjong-scoring/features/practice/yaku-han/han-options";

import { Chip } from "../../../components/chip";
import { themed } from "../../../lib/use-theme";

/**
 * 役翻数練習の出題提示（役名と門前/鳴きバッジ。web の `YakuHanPrompt`）
 * 役翻数出題提示
 *
 * 枠線は持たない（盤面側が出題を囲む枠を与える）。バッジは鳴き状態が
 * 出題されない役でも必ず出す。省くと出題が変わるたびに役名の位置が
 * 上下して読みにくくなるため。
 */
export function YakuHanPrompt({
  yakuName,
  isMenzen,
}: {
  /** 出題する役名（core の日本語識別子。表示時に辞書で訳す） */
  readonly yakuName: string;
  /** 門前で出題されているか（false は鳴き） */
  readonly isMenzen: boolean;
}) {
  const styles = useStyles();
  const t = useTranslations("yakuHanChallenge");
  const tYakuNames = useTranslations("yakuNames");

  return (
    <View style={styles.root}>
      <View style={styles.badgeRow}>
        <Chip tone={isMenzen ? "primary" : "amber"}>
          {yakuHanStateLabel(isMenzen, t)}
        </Chip>
      </View>
      {/* 例: yakuNames.sanshoku_doujun */}
      <Text style={styles.yakuName}>{yakuLabel(yakuName, tYakuNames)}</Text>
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    root: {
      alignItems: "center",
      gap: 12,
    },
    badgeRow: {
      flexDirection: "row",
    },
    yakuName: {
      fontSize: 30,
      fontWeight: "700",
      color: colors.surface900,
      textAlign: "center",
    },
  }),
);
