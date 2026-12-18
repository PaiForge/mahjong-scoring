import { StyleSheet, View } from "react-native";
import { useTranslations } from "use-intl";
import { yakuLabel } from "@mahjong-scoring/features/yaku/yaku-labels";
import type { YakuDetail } from "@mahjong-scoring/core";
import { sumYakuHan } from "@mahjong-scoring/core";
import { orderYakuDetails } from "@mahjong-scoring/features/results/order-yaku-details";

import { useYakuOrder } from "../../../hooks/use-yaku-order-store";
import { borderWidth, radius } from "../../../lib/theme";
import { themed } from "../../../lib/use-theme";
import { DetailTable } from "../../components/detail-table";

/**
 * 役一覧と翻数を表示するコンポーネント
 * 役一覧表示
 *
 * web の `YakuListDisplay` の移植。この練習は役と翻数を与えたうえで点数だけを
 * 答えさせるので、この一覧は答え合わせではなく出題の一部（与件）。手牌の
 * 盤面と設問の間に置く。
 *
 * 表は結果の翻数の内訳と同じ {@link DetailTable}、文言も共通の
 * `challenge.yakuBreakdown` から引く。見出しだけは練習側の「成立役」を使う。
 * 並びは設定の役の並び順（{@link orderYakuDetails}）に載せ替える — 判定順の
 * ままだと問題ごとに同じ役の位置が変わり、制限時間の中で翻数を拾う目が迷う。
 *
 * 折りたたまない（与件が閉じていては解けない）。細い枠と淡い地で区切る。
 * 役名は結果の翻数の内訳（`YakuBreakdown`）と違って役一覧を開く文字にしない
 * — 制限時間の中でシートを開かせない。
 */
export function YakuListDisplay({
  yakuDetails,
}: {
  readonly yakuDetails: readonly YakuDetail[];
}) {
  const styles = useStyles();
  const t = useTranslations("manganScoreCalculationChallenge");
  const tBreakdown = useTranslations("challenge.yakuBreakdown");
  const tYakuNames = useTranslations("yakuNames");
  const yakuOrder = useYakuOrder();

  const ordered = orderYakuDetails(yakuDetails, yakuOrder);
  const totalHan = sumYakuHan(ordered);

  return (
    <View style={styles.frame}>
      <DetailTable
        title={t("yakuListTitle")}
        rows={ordered.map((yaku) => ({
          // 例: yakuNames.chinitsu
          label: yakuLabel(yaku.name, tYakuNames),
          value: tBreakdown("han", { count: yaku.han }),
        }))}
        total={{
          label: tBreakdown("total"),
          value: tBreakdown("han", { count: totalHan }),
        }}
      />
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    frame: {
      borderWidth: borderWidth.panel,
      borderColor: colors.panel,
      borderRadius: radius.panel,
      backgroundColor: colors.surface50,
      padding: 12,
    },
  }),
);
