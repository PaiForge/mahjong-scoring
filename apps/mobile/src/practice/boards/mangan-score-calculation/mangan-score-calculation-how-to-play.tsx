import { StyleSheet, View } from "react-native";
import { useTranslations } from "use-intl";
import {
  MANGAN_SCORE_CALCULATION_DEMO_QUESTION,
  MANGAN_SCORE_CALCULATION_SANMA_DEMO_QUESTION,
} from "@mahjong-scoring/features/practice/mangan-score-calculation/demo-question";

import { useTableMode } from "../../../hooks/use-table-mode";
import { QuestionDisplay } from "../../components/question-display";
import { QuestionPrompt } from "../../components/question-prompt";
import { YakuListDisplay } from "./yaku-list-display";

/**
 * 満貫以上の点数計算の「問題方式」ビジュアルデモ
 * 満貫以上の点数計算 遊び方デモ
 *
 * web の `ManganScoreCalculationHowToPlay` の移植。実際の出題盤面（手牌・
 * 状況・役一覧の提示）を静的に再現し、出題形式を端的に示す。三麻のモードでは三麻の
 * 盤面を見せる。
 */
export function ManganScoreCalculationHowToPlay() {
  const t = useTranslations("manganScoreCalculationChallenge");
  const question =
    useTableMode().tableFormat === "sanma"
      ? MANGAN_SCORE_CALCULATION_SANMA_DEMO_QUESTION
      : MANGAN_SCORE_CALCULATION_DEMO_QUESTION;
  const { yakuDetails } = question;
  return (
    <View style={styles.root}>
      <QuestionDisplay question={question} />
      {yakuDetails && <YakuListDisplay yakuDetails={yakuDetails} />}
      <QuestionPrompt>{t("questionPrompt")}</QuestionPrompt>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 16,
  },
});
