"use client";

import { useTranslations } from "next-intl";
import { tableFormatOf, type ScoreQuestion } from "@mahjong-scoring/core";
import { buildSanmaResultNotes } from "@mahjong-scoring/features/results/sanma-result-notes";
import {
  buildScoreAnswerBreakdown,
  hasScoreAnswerBreakdown,
} from "@mahjong-scoring/features/results/score-answer-breakdown";
import { scoreTableFocusOfQuestion } from "@mahjong-scoring/features/score-table/focus";

import { AnswerReviewPanel } from "./answer-review-panel";
import { SanmaResultNotesPanel } from "./sanma-result-notes-panel";
import { ScoreBreakdownPanel } from "./score-breakdown-panel";
import { ScoreTableExcerptDisclosure } from "./score-table-excerpt-disclosure";
import { TehaiMentsuBreakdown } from "./tehai-mentsu-breakdown";
import { AgariTehaiPatternNotes } from "./tehai-pattern-notes";

interface ScoreAnswerReviewProps {
  readonly question: ScoreQuestion;
  /** 出題の通し番号。問題ごとに作り直して閉じた状態へ戻すために使う */
  readonly questionIndex: number;
  /** 役一覧を与件として出す練習か。真なら翻数の内訳を出さない */
  readonly yakuGiven?: boolean;
}

/**
 * 点数を答える盤面の、止まっている間の答え合わせの面
 * 点数の答え合わせ
 *
 * 点数計算の練習（`ScoreCalculationQuestionBoard`）と模試（`createScoreExamBoard`）が
 * 回答欄の下に置く。面子分解と内訳は正解開示の一部で、回答中に見せると符や待ちの
 * 答えが割れるため、出すのは止まっている間だけ（出すかどうかは呼び出し側が決める）。
 * 結果ページの問題詳細と同じ材料を 1 枚の面（{@link AnswerReviewPanel}）に入れる。
 *
 * 正解の点数だけでは「点数表の引き間違い」と「翻数・符の数え間違い」を切り分け
 * られないので、符と翻数の内訳を 1 つの入口から切り替えて出す。符は 4 翻以下だけ
 * （符で満貫に届いた手は出し、5 翻以上は符が点数に効かないので出さない）。役一覧が
 * 与件の練習では翻数を出さない。面子分解を持たない手（七対子・国士無双）で内訳も
 * 無くても、点数表の抜粋の入口があるので面は出す。
 *
 * 三麻の問題では、面の下にツモの合計と四麻との差などの補足
 * （{@link SanmaResultNotesPanel}）を添える。
 */
export function ScoreAnswerReview({
  question,
  questionIndex,
  yakuGiven = false,
}: ScoreAnswerReviewProps) {
  const tBreakdown = useTranslations("challenge.yakuBreakdown");
  const tAgariScore = useTranslations("agariScore");
  const breakdown = buildScoreAnswerBreakdown(question, tBreakdown, {
    yakuGiven,
  });

  return (
    <>
      <AnswerReviewPanel>
        <TehaiMentsuBreakdown tehai={question.tehai} context={question} />
        {hasScoreAnswerBreakdown(breakdown) && (
          <ScoreBreakdownPanel
            key={questionIndex}
            {...breakdown}
            surface="sunken"
          />
        )}
        <ScoreTableExcerptDisclosure
          key={`score-table-${questionIndex}`}
          focus={scoreTableFocusOfQuestion(question)}
          tableFormat={tableFormatOf(question.sanma?.rule)}
        />
        {/* 間違えやすい形に当たる問題だけ、面の末尾に閉じた入口を添える */}
        <AgariTehaiPatternNotes question={question} flush />
      </AnswerReviewPanel>
      <SanmaResultNotesPanel
        notes={buildSanmaResultNotes(question, tAgariScore)}
      />
    </>
  );
}
