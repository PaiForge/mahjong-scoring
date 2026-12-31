import { useCallback } from "react";
import { StyleSheet, View } from "react-native";
import { useTranslations } from "use-intl";
import { generateMentsuFuQuestion } from "@mahjong-scoring/core";
import { FU_OPTIONS } from "@mahjong-scoring/features/practice/fu-options";
import {
  toQuestionResult,
  type MentsuFuQuestionResult,
} from "@mahjong-scoring/features/practice/mentsu-fu/types";

import { FuroTiles } from "../../../board/furo-tiles";
import type { SanmaReadyBoardProps } from "../../create-recording-board-screens";
import { FuChoiceGrid } from "../../components/fu-choice-grid";
import { PromptLabel } from "../../components/prompt-label";
import { QuestionPlaceholder } from "../../components/question-placeholder";
import { QuestionPrompt } from "../../components/question-prompt";
import { useFuChoiceBoard } from "@mahjong-scoring/features/practice/use-fu-choice-board";
import { CountdownCover } from "../../components/countdown-cover";

/**
 * 面子符の出題盤面（面子の提示と符の選択）
 * 面子符盤面
 *
 * web の `MentsuFuBoard` の移植。出題状態と回答ロジックを内包し、チャレンジ・
 * トレーニング両モードで共有する。web は md の副露を 1.5 倍に拡大しているが、
 * 横倒しの牌を含む槓子でも画面幅に収まるよう lg の牌で描く。
 */
export function MentsuFuBoard({
  sanmaRule,
  showFeedback,
  isCountingDown = false,
  onAnswer,
  onRecordResult,
  onPresentQuestion,
}: SanmaReadyBoardProps<MentsuFuQuestionResult>) {
  const t = useTranslations("mentsuFu");
  const generateQuestion = useCallback(
    () => generateMentsuFuQuestion(undefined, undefined, sanmaRule),
    [sanmaRule],
  );
  const { question, selectedFu, handleSelect } = useFuChoiceBoard({
    generateQuestion,
    options: FU_OPTIONS,
    toResult: toQuestionResult,
    showFeedback,
    onAnswer,
    onRecordResult,
    onPresentQuestion,
  });

  if (!question) {
    return <QuestionPlaceholder label={t("generating")} />;
  }

  return (
    <View style={styles.board}>
      <View style={styles.mentsu}>
        <PromptLabel>{t("mentsuLabel")}</PromptLabel>
        <CountdownCover>
          <View style={styles.tiles}>
            <FuroTiles
              mentsu={question.mentsu}
              furo={question.mentsu.furo}
              size="lg"
            />
          </View>
        </CountdownCover>
      </View>
      <QuestionPrompt>{t("questionPrompt")}</QuestionPrompt>
      <FuChoiceGrid
        options={FU_OPTIONS}
        answer={question.answer}
        selectedFu={selectedFu}
        showFeedback={showFeedback}
        isCountingDown={isCountingDown}
        onSelect={handleSelect}
        columns={3}
        translationNamespace="mentsuFu"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  board: {
    gap: 20,
  },
  mentsu: {
    alignItems: "center",
    gap: 16,
  },
  tiles: {
    minHeight: 64,
    alignItems: "center",
    justifyContent: "center",
  },
});
