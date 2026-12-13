"use client";

import { useTranslations } from "next-intl";
import { type ScoreQuestion } from "@mahjong-scoring/core";
import { paymentToScoreTableAnswer } from "@mahjong-scoring/features/results/payment-adapter";

import { formatScoreAnswer } from "@mahjong-scoring/features/results/format-score-answer";
import type { RevealedScoreAnswerProps } from "@mahjong-scoring/features/results/revealed-score-answer-props";

/**
 * トレーニングで開示する正解の点数
 * 正解開示表示
 *
 * 点数を答える練習（点数表早引き・点数計算）は選択肢を持たないため、回答の
 * フィードバックだけでは正解値が分からない。「わからない」と不正解のあとに
 * 出題文の行と差し替えて出す（{@link import("./question-prompt").QuestionPrompt}
 * の `replacement`）。正解のときは出さない — 選んだ値がそのまま正解で、
 * 枠の色が正誤を示している。
 *
 * 正解の点数は押せない文字。表のどこに載っているかは、末尾の答え合わせの面の
 * 「点数表を確認」（{@link import("./score-table-excerpt-disclosure").ScoreTableExcerptDisclosure}）
 * が行の下に抜粋で見せる。この行は出題文と同じ 1 行に収める約束で、真下に
 * 抜粋を開くと下の回答欄が動くため、ここからは開かない。
 *
 * 出題文と同じ 1 行（20px）に収めるため行間を `leading-5` に詰める。行を
 * 高くすると差し替えた瞬間に回答欄が動く。ロンの点数には単位が無いため
 * 「点」を付ける。
 */
export function RevealedScoreAnswer({
  answer,
  translationNamespace,
}: RevealedScoreAnswerProps) {
  const t = useTranslations(translationNamespace);
  const formatted = formatScoreAnswer(answer, (key) => t(key), {
    ronSuffix: t("pointSuffix"),
  });

  return (
    <p className="text-center text-base leading-5 font-bold text-surface-800">
      {t.rich("revealedAnswer", { answer: () => formatted })}
    </p>
  );
}

/** 点数問題の正解を表示する。 */
export function RevealedScoreQuestionAnswer({
  question,
  translationNamespace,
}: {
  readonly question: ScoreQuestion;
  readonly translationNamespace: string;
}) {
  return (
    <RevealedScoreAnswer
      answer={paymentToScoreTableAnswer(question.answer.payment)}
      translationNamespace={translationNamespace}
    />
  );
}
