"use client";

import { useTranslations } from "next-intl";
import { AnswerComparison } from "../../_components/answer-comparison";
import { ProblemListAccordion } from "../../_components/problem-list-accordion";
import { SanmaResultNotesPanel } from "../../_components/sanma-result-notes-panel";
import { TehaiMentsuBreakdown } from "../../_components/tehai-mentsu-breakdown";
import { QuestionDisplay } from "../../agari-score/_components/question-display";
import { buildSanmaHanNotes } from "@mahjong-scoring/features/results/sanma-result-notes";
import { restoreScoreQuestion } from "@mahjong-scoring/features/results/score-question-result";
import {
  hanCountAnswerComparison,
  hanCountOptionLabel,
} from "@mahjong-scoring/features/practice/han-count/han-options";
import type { HanCountQuestionResult } from "@mahjong-scoring/features/practice/han-count/types";
import { HanBreakdownTable } from "./han-breakdown";

interface HanCountProblemListProps {
  readonly results: readonly HanCountQuestionResult[];
}

/**
 * 翻数即答練習の問題別フィードバック一覧
 * 翻数問題一覧
 *
 * 各問をアコーディオン形式で表示し、展開すると出題された手牌・面子の取り方・
 * 翻数の内訳・正解とユーザー回答を確認できる。翻数だけを突き合わせても
 * 見直しにならない（どの役を数え落としたのかが分からない）ため、出題を
 * そのまま再現したうえで内訳まで並べる。
 *
 * 並び順は点数系の問題別一覧（{@link import("../../_components/score-problem-list").ScoreProblemList}）
 * と同じ「手牌 → 面子の内訳 → 答え合わせ」。翻数の内訳は答え合わせの正解の
 * 行を押すとその行の下に開く（和了形の点数計算の答え合わせの翻数の行と同じ
 * 約束。既定で閉じる）。答え合わせの下に別の入口を置くと、正解の翻数と
 * その内訳が離れる。
 */
export function HanCountProblemList({ results }: HanCountProblemListProps) {
  const t = useTranslations("hanCountChallenge");
  const tAgariScore = useTranslations("agariScore");

  return (
    <ProblemListAccordion
      results={results}
      translationNamespace="hanCountChallenge"
      outcome={(r) => r.outcome}
      renderSummary={(result) => hanCountOptionLabel(result.correctHan, t)}
      renderDetail={(result) => {
        const question = restoreScoreQuestion(
          result.question,
          result.question.isTsumo,
        );
        const { userHan } = result;

        return (
          <div className="space-y-3">
            {question && (
              <>
                <QuestionDisplay question={question} />
                <TehaiMentsuBreakdown
                  tehai={question.tehai}
                  context={question}
                />
              </>
            )}

            <AnswerComparison
              translationNamespace="hanCountChallenge"
              outcome={result.outcome}
              {...hanCountAnswerComparison(result.correctHan, userHan, t)}
              correctBreakdown={
                result.question.yakuDetails.length === 0 ? undefined : (
                  <HanBreakdownTable
                    yakuDetails={result.question.yakuDetails}
                    correctHan={result.correctHan}
                  />
                )
              }
            />
            {question && (
              <SanmaResultNotesPanel
                notes={buildSanmaHanNotes(
                  { ...question, yakuDetails: result.question.yakuDetails },
                  tAgariScore,
                )}
              />
            )}
          </div>
        );
      }}
    />
  );
}
