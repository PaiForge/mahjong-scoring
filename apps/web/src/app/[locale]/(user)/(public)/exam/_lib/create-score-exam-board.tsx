"use client";

import type { ComponentType } from "react";
import { useTranslations } from "next-intl";
import { QuestionGeneratingPlaceholder } from "@/app/[locale]/(user)/(public)/practice/_components/question-generating-placeholder";
import { QuestionPrompt } from "@/app/[locale]/(user)/(public)/practice/_components/question-prompt";
import { TehaiMentsuBreakdown } from "@/app/[locale]/(user)/(public)/practice/_components/tehai-mentsu-breakdown";
import { AgariTehaiPatternNotes } from "@/app/[locale]/(user)/(public)/practice/_components/tehai-pattern-notes";
import { AnswerReviewPanel } from "@/app/[locale]/(user)/(public)/practice/_components/answer-review-panel";
import { ScoreBreakdownPanel } from "@/app/[locale]/(user)/(public)/practice/_components/score-breakdown-panel";
import { RevealedScoreAnswer } from "@/app/[locale]/(user)/(public)/practice/_components/revealed-score-answer";
import { ScoreTableExcerptDisclosure } from "@/app/[locale]/(user)/(public)/practice/_components/score-table-excerpt-disclosure";
import { scoreTableFocusOfQuestion } from "@mahjong-scoring/features/score-table/focus";
import { useScoreQuestionBoard } from "@mahjong-scoring/features/practice/use-score-question-board";
import { useTrainingAnswerVisibility } from "@mahjong-scoring/features/practice/use-training-mode";
import { paymentToScoreTableAnswer } from "@mahjong-scoring/features/results/payment-adapter";
import type { RecordingPracticeBoardProps } from "@mahjong-scoring/features/practice/board-props";
import type { ScoreQuestionResult } from "@mahjong-scoring/features/results/score-question-result";
import { buildScoreAnswerBreakdown } from "@mahjong-scoring/features/results/score-answer-breakdown";
import { QuestionDisplay } from "@/app/[locale]/(user)/(public)/practice/agari-score/_components/question-display";
import type { ScoreExamBoardConfig } from "@mahjong-scoring/features/exam/score-exam-board-config";
import { ScoreExamAnswerForm } from "../_components/score-exam-answer-form";

/**
 * 昇級試験（点数計算）の出題盤面を生成するファクトリー関数
 * 昇級試験盤面生成
 *
 * 級ごとに違うのは出題条件・点数帯・翻訳名前空間だけで、手牌の提示から回答
 * フォームまでの構図は共通なので、盤面そのものはここ 1 箇所で組む。各級の
 * `_components/<級>-exam-board.tsx` はこの関数を呼ぶだけになり、そのファイルの
 * TSDoc が「その級で何を測っているか」を書く場所になる。
 *
 * どの級も役一覧を表示しない。受験者が手牌から翻数（級によっては符も）を自力で
 * 数えるのが試験の要件であり、役を出すと最初の判断を肩代わりしてしまうため。
 *
 * 盤面はフィードバック枠で囲まずに単体で置く。盤面が自前で枠を持つため二重枠に
 * なり、狭い画面ではそのぶん手牌が小さくなる。回答は select を選んだ時点で
 * 確定し（{@link ScoreExamAnswerForm} 参照。「回答する」ボタンは無い）、正誤は
 * その select 自身の枠と地の色が返す。選択肢を持つ試験（符）が選択肢ボタンを
 * タップで確定し、そのボタンを染めるのと同じ作法・同じ配色・同じタイミングに
 * なる。本番の試験では正解そのものは出さず、答え合わせは結果ページの問題別
 * フィードバック一覧で行う。
 *
 * 同じ盤面を模試（`/exam/<級>/training`。時間無制限・記録なしのトレーニング）
 * でも描く。模試では回答後の停止中と「わからない」の開示中に、正解の点数を
 * 出題の直下に（練習の点数即答と同じ答え合わせ）、翻数の内訳
 * （{@link YakuBreakdown}）と、4 翻以下なら符の内訳（{@link FuBreakdown}）を
 * 回答欄の下に出す。試験は役一覧を出さないので、点数を間違えたとき
 * 「点数表の引き間違い」と「翻数・符の数え間違い」を内訳なしには
 * 切り分けられない。符を手牌から積み上げる級（1級・初段）では、面子分解だけ
 * では副底・門前加符・ツモ符・待ち符と切り上げが見えない。5 翻以上では符が
 * 点数に効かないので出さない（3 翻 70 符の満貫のように符で満貫に届いた手には
 * 出す。結果ページの問題別詳細と同じ境目）。表と置き場所は翻数即答練習のトレーニング
 * （面子分解と一緒に答え合わせの資料の面 {@link AnswerReviewPanel} に入れ、
 * 閉じた状態から）と同じで、既に見た手を振り返る操作が画面で変わらない。役満止まりの注記は結果ページの問題別詳細と同じ
 * （{@link buildScoreAnswerBreakdown}）。本番の試験では出さない — 読ませている間も
 * タイマーが進むうえ、内訳は結果ページの問題別詳細が引き受ける。
 * 模試の答え合わせでは、開示した正解の点数を押すとそのセルをハイライトした
 * 点数早見表がモーダルで開く（点数表早引き練習と同じ導線）。点数を間違えたとき、
 * 表のどこを引くべきだったかをその場で確かめるため。正解したときは開示の行が
 * 出ないので開けないが、選んだ値がそのまま正解で、引き方は合っている。
 * 解いている途中には出さない — 本番と同じ条件で解くのが模試の意味で、
 * 表を見ながら答えられると本番の練習にならない。
 * 出題条件・選択肢は本番と同じで、違うのは答え合わせの有無だけ。
 *
 * @remarks
 * ルール設定ストア（連風牌4符・切り上げ満貫）を読まないことがこの盤面の不変条件。
 * 合格ラインは全受験者に同じ 1 本で、出題も選択肢も端末ローカルの設定に
 * 依存してはならない（設定を変えた端末で有利にも不利にもならないこと）。模試も
 * 本番と同じ問題・同じ選択肢で解けることに意味があるため、この不変条件は
 * 模試でも崩さない。各級の `_lib/__tests__/exam-options.test.ts` がこのモジュールを
 * 含めて import を検査する。
 */
export function createScoreExamBoard(
  config: ScoreExamBoardConfig,
): ComponentType<RecordingPracticeBoardProps<ScoreQuestionResult>> {
  const { translationNamespace, generateOptions, scoreRange, maxRetries } =
    config;

  function ScoreExamBoard({
    showFeedback,
    lastAnswerCorrect,
    isCountingDown = false,
    isTraining = false,
    onAnswer,
    onRecordResult,
    onPresentQuestion,
  }: RecordingPracticeBoardProps<ScoreQuestionResult>) {
    const t = useTranslations(translationNamespace);
    const tBreakdown = useTranslations("challenge.yakuBreakdown");

    const { question, questionIndex, handleSubmit } = useScoreQuestionBoard({
      generateOptions,
      maxRetries,
      showFeedback,
      onAnswer,
      onRecordResult,
      onPresentQuestion,
    });
    // 模試では開示時だけでなく回答後の停止中も答え合わせを出す。
    // 本番の試験ではどちらも立たない（トレーニングのビューだけが提供する）。
    // 翻数の内訳は正解でも出す（数え方を確かめたい局面）が、正解の点数は
    // 出さない — 選んだ値がそのまま正解で、select の色が正誤を示している
    const { showAnswer, showBreakdown } =
      useTrainingAnswerVisibility(lastAnswerCorrect);

    if (!question) {
      // 出来上がった盤面と同じ高さで待つ（`loading.tsx` のフォールバックと同値）
      return (
        <QuestionGeneratingPlaceholder
          label={t("generating")}
          boardHeight="scoreExam"
        />
      );
    }

    const scoreTableFocus = scoreTableFocusOfQuestion(question);

    return (
      <div className="space-y-6">
        <QuestionDisplay
          question={question}
          mobileFrame={isTraining ? "fullBleedFlushTop" : "fullBleed"}
        />

        <QuestionPrompt
          replacement={
            showAnswer ? (
              <RevealedScoreAnswer
                answer={paymentToScoreTableAnswer(question.answer.payment)}
                translationNamespace={translationNamespace}
              />
            ) : undefined
          }
        >
          {t("questionPrompt")}
        </QuestionPrompt>

        <ScoreExamAnswerForm
          question={question}
          questionIndex={questionIndex}
          onSubmit={handleSubmit}
          disabled={showFeedback || isCountingDown}
          showFeedback={showFeedback}
          lastAnswerCorrect={lastAnswerCorrect}
          translationNamespace={translationNamespace}
          scoreRange={scoreRange}
        />

        {/* 面子分解と内訳は正解開示の一部。回答中に見せると符の答えが割れるため
            止まっている間だけ、1 枚の面（AnswerReviewPanel）に入れて出す
            （結果ページの問題詳細と同じ材料）。置き場所が手牌の直下ではなく
            末尾なのは、開示の瞬間に回答欄を動かさないため。面の直下には
            シェルの「次の問題へ」が続くので、枠で境目を付ける。
            符と翻数の内訳は 1 つの入口から切り替える。符は 4 翻以下だけ
            （符で満貫に届いた手は出し、5 翻以上は符が点数に効かないので
            出さない）。試験は符を答えさせない。問題ごとに作り直して閉じた
            状態へ戻す */}
        {showBreakdown && (
          <AnswerReviewPanel>
            <TehaiMentsuBreakdown tehai={question.tehai} context={question} />
            <ScoreBreakdownPanel
              key={questionIndex}
              {...buildScoreAnswerBreakdown(question, tBreakdown, {
                yakuGiven: false,
              })}
              surface="sunken"
            />
            {/* 間違えやすい形に当たる問題だけ、面の末尾に閉じた入口を添える */}
            <ScoreTableExcerptDisclosure
              key={`score-table-${questionIndex}`}
              focus={scoreTableFocus}
            />
            <AgariTehaiPatternNotes question={question} flush />
          </AnswerReviewPanel>
        )}
      </div>
    );
  }

  ScoreExamBoard.displayName = `ScoreExamBoard(${translationNamespace})`;

  return ScoreExamBoard;
}
