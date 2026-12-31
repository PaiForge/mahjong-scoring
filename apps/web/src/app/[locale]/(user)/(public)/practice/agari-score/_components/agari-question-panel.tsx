import type {
  ScoreQuestion,
  UserAnswer,
  JudgementResult,
} from "@mahjong-scoring/core";
import type { ScorePracticeModeFlags } from "@mahjong-scoring/features/practice/score/generator-options";
import { isOya } from "@mahjong-scoring/core";
import { QuestionDisplay } from "./question-display";
import { TehaiMentsuBreakdown } from "../../_components/tehai-mentsu-breakdown";
import { AgariTehaiPatternNotes } from "../../_components/tehai-pattern-notes";
import { ScorePracticeAnswerForm } from "./score-practice-answer-form";
import { ResultDisplay } from "./result-display";
import { hasMentsuBreakdown } from "@mahjong-scoring/features/board/mentsu-breakdown";
import { answerModeKey } from "@mahjong-scoring/features/practice/score/answer-mode";
import { questionAnswerRules } from "@mahjong-scoring/features/practice/score/question-double-yakuman";
import { AGARI_SCORE_TOUR_ID } from "../_lib/tour-ids";
import type { ReactNode } from "react";

/** 通常練習と役別練習で、手牌・ヒント・入力・答え合わせの配置を揃える。 */
export function AgariQuestionPanel({
  currentQuestion,
  mode,
  userAnswer,
  judgementResult,
  isAnswered,
  questionSeq,
  handleSubmit,
  share,
  children,
}: {
  currentQuestion: ScoreQuestion;
  mode: ScorePracticeModeFlags;
  userAnswer?: UserAnswer;
  judgementResult?: JudgementResult;
  isAnswered: boolean;
  questionSeq: number;
  handleSubmit: (answer: UserAnswer) => void;
  /** 答え合わせで面子分解の左に並べる「共有」（`ProblemShareButton`）。置かない画面では渡さない */
  share?: ReactNode;
  children?: ReactNode;
}) {
  const { requireYaku, requireHanFu, exactHan, requireFuForMangan } = mode;
  return (
    <>
      {/* Question */}
      {/* 盤面はカードの先頭。タイトル帯との間に白帯が出ないよう上も詰める */}
      <QuestionDisplay
        question={currentQuestion}
        mobileFrame="fullBleedFlushTop"
        tourId={AGARI_SCORE_TOUR_ID.board}
      />
      {/* Answer area（開示時は userAnswer / judgementResult なしで結果表示を出す）
            答え合わせの組み方（面子分解 → 表 を 1 組にして、その下に「次の問題へ」）
            と余白は聴牌形の点数計算の結果（TenpaiScoreResult）と同じにする。
            面子分解は回答中もヒントとして同じ位置に出す（回答中は符と翻を書いた
            候補の切り替えを伏せる）。置き場所が手牌の直下なのは
            TehaiMentsuBreakdown の TSDoc のとおりで、回答の前後で入口が動かない
            よう、どちらの段階でも組の先頭に置く */}
      {isAnswered ? (
        <div className="space-y-4 sm:space-y-6">
          <div className="space-y-4">
            {/* どちらも無い手（変則手で共有も置かない画面）では行ごと消す */}
            <div className="flex justify-end gap-6 empty:hidden">
              {share}
              <TehaiMentsuBreakdown
                tehai={currentQuestion.tehai}
                context={currentQuestion}
              />
            </div>
            <ResultDisplay
              question={currentQuestion}
              userAnswer={userAnswer}
              result={judgementResult}
              requireYaku={requireYaku}
              requireHanFu={requireHanFu}
              exactHan={exactHan}
              requireFuForMangan={requireFuForMangan}
              // 間違えやすい形に当たる問題だけ、注意書きの入口を答え合わせの面の
              // 末尾（内訳の入口の下）に添える（既定では閉じている）
              notes={
                <AgariTehaiPatternNotes question={currentQuestion} flush />
              }
            />
          </div>
          {children}
        </div>
      ) : (
        /* 面子分解のヒントとフォームは、盤面全体の余白ではなく近い間隔で組にする */
        <div className="space-y-4">
          {/* 七対子・国士無双は分解を持たない。包みごと置かず、ツアーが
                空の要素を照らさないようにする（無い対象はツアーが飛ばす） */}
          {hasMentsuBreakdown(currentQuestion.tehai, currentQuestion) && (
            <div data-tour-id={AGARI_SCORE_TOUR_ID.hint}>
              <TehaiMentsuBreakdown
                tehai={currentQuestion.tehai}
                context={currentQuestion}
                hint
              />
            </div>
          )}
          {/* 答え方が変わったら回答欄を作り直し、入力をやり直させる。入力を
                残すと、点数だけを問う設定（選んだ時点で送る）へ切り替えたとき、
                選び済みの点数が送られず「回答する」も無い状態になる */}
          <ScorePracticeAnswerForm
            key={`${questionSeq}:${answerModeKey(mode)}`}
            onSubmit={handleSubmit}
            disabled={isAnswered}
            isTsumo={currentQuestion.isTsumo}
            isOya={isOya(currentQuestion.jikaze)}
            requireYaku={requireYaku}
            requireHanFu={requireHanFu}
            exactHan={exactHan}
            requireFuForMangan={requireFuForMangan}
            // 三麻の問題は、選択肢（切り上げ満貫・ダブル役満）を問題のルールで決める
            rules={questionAnswerRules(currentQuestion)}
            autoSubmit
          />
        </div>
      )}
    </>
  );
}
