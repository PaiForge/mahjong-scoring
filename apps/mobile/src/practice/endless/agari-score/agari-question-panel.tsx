import type {
  ScoreQuestion,
  UserAnswer,
  JudgementResult,
} from "@mahjong-scoring/core";
import type { ScorePracticeModeFlags } from "@mahjong-scoring/features/practice/score/generator-options";
import { isOya } from "@mahjong-scoring/core";
import { answerModeKey } from "@mahjong-scoring/features/practice/score/answer-mode";
import { BoardBleedProvider } from "../../../board/board-bleed";
import { SessionPanes } from "../../../components/session-panes";
import { TehaiMentsuBreakdown } from "../../../board/tehai-mentsu-breakdown";
import { AgariTehaiPatternNotes } from "../../../board/tehai-pattern-notes";
import { QuestionDisplay } from "../../components/question-display";
import { questionAnswerRules } from "@mahjong-scoring/features/practice/score/question-double-yakuman";
import { ResultDisplay } from "./result-display";
import { ScorePracticeAnswerForm } from "./score-practice-answer-form";
import { View, StyleSheet } from "react-native";

/** 通常練習と役別練習で、手牌・ヒント・入力・答え合わせの配置を揃える。 */
export function AgariQuestionPanel({
  currentQuestion,
  mode,
  userAnswer,
  judgementResult,
  isAnswered,
  questionSeq,
  handleSubmit,
}: {
  currentQuestion: ScoreQuestion;
  mode: ScorePracticeModeFlags;
  userAnswer?: UserAnswer;
  judgementResult?: JudgementResult;
  isAnswered: boolean;
  questionSeq: number;
  handleSubmit: (answer: UserAnswer) => void;
}) {
  const { requireYaku, requireHanFu, exactHan, requireFuForMangan } = mode;
  return (
    <>
      <BoardBleedProvider flushTop>
        <SessionPanes
          gap={24}
          question={<QuestionDisplay question={currentQuestion} />}
        >
          {isAnswered ? (
            // 面子分解は回答中のヒントと同じ位置（答え合わせでは候補の切り替えも出す）
            <View style={styles.answered}>
              <View style={styles.result}>
                <TehaiMentsuBreakdown
                  tehai={currentQuestion.tehai}
                  context={currentQuestion}
                />
                <ResultDisplay
                  question={currentQuestion}
                  userAnswer={userAnswer}
                  result={judgementResult}
                  requireYaku={requireYaku}
                  requireHanFu={requireHanFu}
                  exactHan={exactHan}
                  requireFuForMangan={requireFuForMangan}
                  // 間違えやすい形に当たる問題だけ、答え合わせの一覧の末尾に閉じた
                  // 入口を添える（web と同じ）
                  notes={
                    <AgariTehaiPatternNotes
                      question={currentQuestion}
                      placement="divided"
                    />
                  }
                />
              </View>
            </View>
          ) : (
            <View style={styles.answering}>
              {/* 回答中のヒント。答え合わせと同じ位置に置き、回答の前後で
                      入口を動かさない（web と同じ） */}
              <TehaiMentsuBreakdown
                tehai={currentQuestion.tehai}
                context={currentQuestion}
                hint
              />
              {/* 答え方が変わったら欄を作り直し、入力をやり直させる */}
              <ScorePracticeAnswerForm
                key={`${questionSeq}:${answerModeKey(mode)}`}
                onSubmit={handleSubmit}
                isTsumo={currentQuestion.isTsumo}
                isOya={isOya(currentQuestion.jikaze)}
                requireYaku={requireYaku}
                requireHanFu={requireHanFu}
                exactHan={exactHan}
                requireFuForMangan={requireFuForMangan}
                // 三麻の問題は、選択肢（切り上げ満貫・ダブル役満）を問題のルールで決める
                rules={questionAnswerRules(currentQuestion)}
                autoSubmit
                submitInFooter
              />
            </View>
          )}
        </SessionPanes>
      </BoardBleedProvider>
    </>
  );
}
const styles = StyleSheet.create({
  answered: {
    gap: 24,
  },
  result: {
    gap: 16,
  },
  answering: {
    gap: 16,
  },
});
