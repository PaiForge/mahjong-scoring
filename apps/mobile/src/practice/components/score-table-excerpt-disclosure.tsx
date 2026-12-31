import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useTranslations } from "use-intl";
import { DEFAULT_TABLE_FORMAT, type TableFormat } from "@mahjong-scoring/core";
import type { ScoreTableFocus } from "@mahjong-scoring/features/score-table/focus";

import {
  DisclosureLabel,
  DisclosureTrigger,
} from "../../components/disclosure-trigger";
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
  tableFormat = DEFAULT_TABLE_FORMAT,
}: {
  /** この問題の正解の位置（親子・ロンツモ・翻・符） */
  readonly focus: ScoreTableFocus;
  /** 問題の対局の形式。抜粋とシートを同じ形式で開く（既定は四麻） */
  readonly tableFormat?: TableFormat;
}) {
  const t = useTranslations("scoreTable");
  const [isOpen, setIsOpen] = useState(false);
  const [isFullOpen, setIsFullOpen] = useState(false);

  return (
    <View>
      <DisclosureTrigger
        isOpen={isOpen}
        onPress={() => setIsOpen((open) => !open)}
        testID="score-table-excerpt-disclosure"
      >
        <DisclosureLabel>{t("viewScoreTable")}</DisclosureLabel>
      </DisclosureTrigger>
      {isOpen && (
        <View style={styles.body}>
          <ScoreTableExcerpt
            focus={focus}
            tableFormat={tableFormat}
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
        tableFormat={tableFormat}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingBottom: 4,
  },
});
