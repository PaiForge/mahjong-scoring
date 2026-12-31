import { StyleSheet, View } from "react-native";
import { useTranslations } from "use-intl";
import { findAgariHighlight } from "@mahjong-scoring/features/practice/mentsu-jantou-fu/find-agari-highlight";
import { type MentsuJantouFuQuestionResult } from "@mahjong-scoring/features/practice/mentsu-jantou-fu/types";

import { TehaiDisplay } from "../../../board/tehai-display";
import { useRuleSettingsStore } from "../../../hooks/use-rule-settings-store";
import type { SanmaReadyBoardProps } from "../../create-recording-board-screens";
import { QuestionPlaceholder } from "../../components/question-placeholder";
import { QuestionPrompt } from "../../components/question-prompt";
import { FuItemRow } from "./fu-item-row";
import { useMentsuJantouFuBoard } from "@mahjong-scoring/features/practice/mentsu-jantou-fu/use-mentsu-jantou-fu-board";
import { SessionPanes } from "../../../components/session-panes";
import { CountdownCover } from "../../components/countdown-cover";

/** 行ごとに選んだ符（未選択の行は undefined） */
/**
 * 面子と雀頭の符の出題盤面（手牌の提示と要素ごとの入力・一括判定）
 * 面子雀頭符盤面
 *
 * web の `MentsuJantouFuBoard` の移植。出題状態と回答ロジック（全行が埋まった
 * 時点で送る）は `useMentsuJantouFuBoard` が持ち、チャレンジ・トレーニング両モードで
 * 共有する。
 */
export function MentsuJantouFuBoard({
  sanmaRule,
  showFeedback,
  isCountingDown = false,
  onAnswer,
  onRecordResult,
  onPresentQuestion,
}: SanmaReadyBoardProps<MentsuJantouFuQuestionResult>) {
  const t = useTranslations("mentsuJantouFu");
  const renfonpaiAs4Fu = useRuleSettingsStore((s) => s.renfonpaiAs4Fu);
  const { question, answers, isRevealed, handleSelect } =
    useMentsuJantouFuBoard({
      renfonpaiAs4Fu,
      sanmaRule,
      showFeedback,
      onAnswer,
      onRecordResult,
      onPresentQuestion,
    });

  if (!question) {
    return <QuestionPlaceholder label={t("generating")} />;
  }

  const agariHighlight = findAgariHighlight(
    question.items,
    question.context.agariHai,
  );
  return (
    <SessionPanes
      gap={16}
      question={
        <CountdownCover>
          <TehaiDisplay tehai={question.tehai} context={question.context} />
        </CountdownCover>
      }
    >
      <QuestionPrompt>{t("questionPrompt")}</QuestionPrompt>
      {/* 各行の牌も問題の一部。数字は手牌の場所にだけ出す */}
      <CountdownCover showValue={false}>
        <View style={styles.items}>
          {question.items.map((item, i) => (
            <FuItemRow
              key={item.id}
              index={i}
              item={item}
              answer={answers[i]}
              showFeedback={showFeedback}
              isRevealed={isRevealed}
              isCountingDown={isCountingDown}
              highlightedTileIndex={
                agariHighlight?.itemId === item.id
                  ? agariHighlight.tileIndex
                  : undefined
              }
              onSelect={handleSelect}
            />
          ))}
        </View>
      </CountdownCover>
    </SessionPanes>
  );
}

const styles = StyleSheet.create({
  items: {
    gap: 8,
  },
});
