import { StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import type { HaiKindId, MachiSelectionJudgement } from "@mahjong-scoring/core";

import { useFooterAction } from "../../../components/footer-action";
import { useColors } from "../../../lib/use-theme";
import { QuestionPrompt } from "../../components/question-prompt";
import { MachiPicker } from "./machi-picker";

/**
 * 待ち牌を選ぶ段階（`machi`。web の `TenpaiMachiPhase`）
 * 待ち牌の段階
 *
 * 回答すると正誤を見せたまま同じ段階に留まり、「点数計算へ進む」で次へ。
 * 判定も進むも盤面の先頭へ戻してから行う。「待ちを回答する」「点数計算へ進む」は
 * 画面の下端の帯に同じ位置で入れ替わる（`useFooterAction`）。選んだ数はボタンの
 * 上に添え、判定後も行の高さを残す（帯の丈を変えない）。
 */
export function MachiPhase({
  selectedMachi,
  machiJudgement,
  scrollToTop,
  onToggle,
  onSubmit,
  onProceed,
}: {
  readonly selectedMachi: readonly HaiKindId[];
  readonly machiJudgement: MachiSelectionJudgement | undefined;
  readonly scrollToTop: () => void;
  readonly onToggle: (hai: HaiKindId) => void;
  readonly onSubmit: () => void;
  readonly onProceed: () => void;
}) {
  const t = useTranslations("tenpaiScore");
  const colors = useColors();
  const handleSubmit = () => {
    scrollToTop();
    onSubmit();
  };
  const handleProceed = () => {
    scrollToTop();
    onProceed();
  };
  useFooterAction(
    machiJudgement
      ? {
          label: t("machi.proceed"),
          onPress: handleProceed,
          note: "",
          testID: "machi-proceed",
        }
      : {
          label: t("machi.submit"),
          onPress: handleSubmit,
          disabled: selectedMachi.length === 0,
          note: t("machi.selectedCount", { count: selectedMachi.length }),
          testID: "machi-submit",
        },
  );
  return (
    <View style={styles.stage}>
      <QuestionPrompt
        replacement={
          machiJudgement && (
            <Text
              style={[
                styles.verdict,
                {
                  color: machiJudgement.isCorrect
                    ? colors.success
                    : colors.destructive,
                },
              ]}
            >
              {machiJudgement.isCorrect
                ? t("machi.correct", { count: machiJudgement.correct.length })
                : t("machi.incorrect")}
            </Text>
          )
        }
      >
        {t("machi.prompt")}
      </QuestionPrompt>

      <MachiPicker
        selected={selectedMachi}
        onToggle={onToggle}
        judgement={machiJudgement}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    gap: 16,
  },
  verdict: {
    textAlign: "center",
    fontSize: 14,
    fontWeight: "700",
  },
});
