import { StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import { Grid } from "../../../components/grid";
import { kazeNameKey } from "@mahjong-scoring/core";
import type { Kazehai } from "@mahjong-scoring/core";
import type { JantouFuQuestionResult } from "@mahjong-scoring/features/practice/jantou-fu/types";
import { useJantouFuBoard } from "@mahjong-scoring/features/practice/jantou-fu/use-jantou-fu-board";

import { useRuleSettingsStore } from "../../../hooks/use-rule-settings-store";
import { themed, useColors } from "../../../lib/use-theme";
import type { SanmaReadyBoardProps } from "../../create-recording-board-screens";
import { ChoiceButton } from "../../components/choice-button";
import { QuestionPlaceholder } from "../../components/question-placeholder";
import { QuestionPrompt } from "../../components/question-prompt";
import { choiceFeedbackProps } from "../../feedback-styles";
import { LocaleHai } from "../../../components/locale-hai";
import { CountdownCover } from "../../components/countdown-cover";

/** 場風・自風の提示 */
function KazeContext({
  bakaze,
  jikaze,
}: {
  readonly bakaze: Kazehai;
  readonly jikaze: Kazehai;
}) {
  const styles = useStyles();
  const t = useTranslations("jantouFu");
  const tCommon = useTranslations("common");
  // 例: common.kazeNames.ton
  const kazeName = (kaze: Kazehai) => tCommon(`kazeNames.${kazeNameKey(kaze)}`);
  return (
    <View style={styles.context}>
      <View style={styles.contextItem}>
        <Text style={styles.contextLabel}>{t("bakaze")}</Text>
        <Text style={styles.contextValue}>{kazeName(bakaze)}</Text>
      </View>
      <View style={styles.contextItem}>
        <Text style={styles.contextLabel}>{t("jikaze")}</Text>
        <Text style={styles.contextValue}>{kazeName(jikaze)}</Text>
      </View>
    </View>
  );
}

/**
 * 雀頭符の出題盤面（場風・自風の提示と 4 択）
 *
 * web の `JantouFuBoard` の移植。出題状態と回答ロジックは `useJantouFuBoard` が持ち、チャレンジ・
 * トレーニング両モードで共有する。
 */
export function JantouFuBoard({
  sanmaRule,
  showFeedback,
  isCountingDown = false,
  onAnswer,
  onRecordResult,
  onPresentQuestion,
}: SanmaReadyBoardProps<JantouFuQuestionResult>) {
  const styles = useStyles();
  const colors = useColors();
  const t = useTranslations("jantouFu");
  const renfonpaiAs4Fu = useRuleSettingsStore((s) => s.renfonpaiAs4Fu);
  const { question, selectedHai, handleSelect } = useJantouFuBoard({
    renfonpaiAs4Fu,
    sanmaRule,
    showFeedback,
    onAnswer,
    onRecordResult,
    onPresentQuestion,
  });

  if (!question) return <QuestionPlaceholder label={t("generating")} />;

  return (
    <View style={styles.board}>
      {/* 問題は場風・自風。選択肢の牌は風が分かるまで答えにならないので見せる */}
      <CountdownCover>
        <KazeContext
          bakaze={question.context.bakaze}
          jikaze={question.context.jikaze}
        />
      </CountdownCover>
      <QuestionPrompt>{t("selectCorrectHead")}</QuestionPrompt>
      <Grid columns={2}>
        {question.choices.map((choice, i) => (
          <ChoiceButton
            key={`${question.id}-${choice.hai}`}
            index={i}
            onSelect={handleSelect}
            style={styles.choice}
            {...choiceFeedbackProps(
              {
                showFeedback,
                isCountingDown,
                isSelected: selectedHai === choice.hai,
                isCorrect: choice.isCorrect,
              },
              colors,
            )}
          >
            <LocaleHai hai={choice.hai} size="md" />
          </ChoiceButton>
        ))}
      </Grid>
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    board: {
      gap: 20,
    },
    context: {
      flexDirection: "row",
      justifyContent: "center",
      gap: 24,
    },
    contextItem: {
      alignItems: "center",
      gap: 4,
    },
    contextLabel: {
      fontSize: 14,
      color: colors.surface400,
    },
    contextValue: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.surface900,
    },
    choice: {
      paddingVertical: 20,
    },
  }),
);
