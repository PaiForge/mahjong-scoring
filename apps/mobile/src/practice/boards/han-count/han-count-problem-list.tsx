import { StyleSheet, View } from "react-native";
import { useTranslations } from "use-intl";
import {
  hanCountAnswerComparison,
  hanCountOptionLabel,
} from "@mahjong-scoring/features/practice/han-count/han-options";
import type { HanCountQuestionResult } from "@mahjong-scoring/features/practice/han-count/types";
import { buildSanmaHanNotes } from "@mahjong-scoring/features/results/sanma-result-notes";
import { restoreScoreQuestion } from "@mahjong-scoring/features/results/score-question-result";

import { TehaiDisplay } from "../../../board/tehai-display";
import { TehaiMentsuBreakdown } from "../../../board/tehai-mentsu-breakdown";
import { AnswerComparison } from "../../components/answer-comparison";
import { SanmaResultNotesPanel } from "../../components/sanma-result-notes-panel";
import { ProblemListAccordion } from "../../components/problem-list-accordion";
import { HanBreakdownTable } from "./han-breakdown";

/**
 * 翻数即答練習の問題別一覧（web の `HanCountProblemList`）
 * 翻数問題一覧
 *
 * 展開すると出題された手牌・面子の取り方・翻数の内訳・正解とユーザー回答を
 * 確認できる。並び順は点数系の問題別一覧と同じ「手牌 → 面子の内訳 → 答え合わせ」。
 * 翻数の内訳は答え合わせの正解の行を押すとその行の下に開く（和了形の点数計算の
 * 答え合わせの翻数の行と同じ約束。web と同じ）。
 */
export function HanCountProblemList({
  results,
}: {
  readonly results: readonly HanCountQuestionResult[];
}) {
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
          <View style={styles.detail}>
            {question && (
              <>
                {/* 出題データは盤面のコンテキストを平坦に含むので、そのまま渡す */}
                <TehaiDisplay tehai={question.tehai} context={question} />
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
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  detail: {
    gap: 12,
  },
});
