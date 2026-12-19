import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import type { ScoreTableFocus } from "@mahjong-scoring/features/score-table/focus";

import { ChevronDownIcon } from "../../components/icons/icons";
import { radius } from "../../lib/theme";
import { themed, useColors } from "../../lib/use-theme";
import { ScoreTableExcerpt } from "../../score-table/score-table-excerpt";
import { ScoreTableModal } from "../endless/agari-score/score-table-modal";

/**
 * トレーニング・模試の答え合わせの面に置く「点数表を確認」の開閉行
 * （web の `ScoreTableExcerptDisclosure`）
 * 点数表抜粋の開閉行
 *
 * 押すと行のすぐ下に、この和了の点数表の抜粋（正解の行と前後 1 行。正解の
 * セルをハイライト）を開く。切り替え付きの全体は抜粋の「点数表全体を見る」
 * からシートで開く（和了形の点数計算の答え合わせの点数の行・結果の問題別
 * 詳細の正解の行と同じ約束）。
 *
 * トレーニングの正解（`RevealedScoreAnswer`）は出題文と同じ 1 行に収める
 * 約束で、その真下に抜粋を開くと回答欄が動く。そのため正解の値そのものは
 * 押せる形にせず、末尾の答え合わせの面（`AnswerReviewPanel`）の 1 行として
 * 「内訳を確認」と並べる。入口の形（文言を左・右端に矢印・押している間は
 * 地の色）も同じ面の「内訳を確認」（`BreakdownPanel`）にそろえる。
 *
 * 既定で閉じる。問題が変わったら閉じた状態に戻すため、置く側が問題ごとに
 * 作り直す（`key`）。
 */
export function ScoreTableExcerptDisclosure({
  focus,
}: {
  /** この問題の正解の位置（親子・ロンツモ・翻・符） */
  readonly focus: ScoreTableFocus;
}) {
  const styles = useStyles();
  const colors = useColors();
  const t = useTranslations("scoreTable");
  const [isOpen, setIsOpen] = useState(false);
  const [isFullOpen, setIsFullOpen] = useState(false);

  return (
    <View>
      <Pressable
        onPress={() => setIsOpen((open) => !open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        testID="score-table-excerpt-disclosure"
        style={({ pressed }) => [styles.trigger, pressed && styles.pressed]}
      >
        <Text style={styles.triggerLabel}>{t("viewScoreTable")}</Text>
        <View style={isOpen && styles.chevronOpen}>
          <ChevronDownIcon size={18} color={colors.surface400} />
        </View>
      </Pressable>
      {isOpen && (
        <View style={styles.body}>
          <ScoreTableExcerpt
            focus={focus}
            onOpenFull={() => setIsFullOpen(true)}
            linkInset={0}
          />
        </View>
      )}
      <ScoreTableModal
        isOpen={isFullOpen}
        onClose={() => setIsFullOpen(false)}
        focus={focus}
        highlighted
      />
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    trigger: {
      minHeight: 44,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
      borderRadius: radius.md,
    },
    pressed: {
      backgroundColor: colors.surface100,
    },
    triggerLabel: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.surface700,
    },
    chevronOpen: {
      transform: [{ rotate: "180deg" }],
    },
    body: {
      paddingBottom: 4,
    },
  }),
);
