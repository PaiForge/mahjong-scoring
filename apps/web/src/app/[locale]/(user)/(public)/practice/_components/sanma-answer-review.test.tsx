import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  generateValidScoreQuestion,
  mulberry32,
  type ScoreQuestion,
} from "@mahjong-scoring/core";
import { toScoreQuestionResult } from "@mahjong-scoring/features/results/score-question-result";
// 牌を描くので TileImageProvider で包む render を使う
import { render } from "@/test/tile-image-render";

vi.mock("next-intl", async () => await import("@/test/intl-mock"));
vi.mock("use-intl", async () => await import("@/test/intl-mock"));

// 点数表の部品には、どの形式で開いたかだけを見る
vi.mock(
  "@/app/[locale]/(user)/(public)/reference/score-table/_components/score-table-excerpt",
  () => ({
    ScoreTableExcerpt: ({
      tableFormat,
      onOpenFull,
    }: {
      readonly tableFormat?: string;
      readonly onOpenFull: () => void;
    }) => (
      <button type="button" onClick={onOpenFull}>
        excerpt:{tableFormat}
      </button>
    ),
  }),
);
vi.mock(
  "@/app/[locale]/(user)/(public)/reference/score-table/_components/score-table-modal",
  () => ({
    ScoreTableModal: ({
      isOpen,
      tableFormat,
    }: {
      readonly isOpen: boolean;
      readonly tableFormat?: string;
    }) => (isOpen ? <p>modal:{tableFormat}</p> : undefined),
  }),
);

import { ScoreAnswerReview } from "./score-answer-review";
import { ScoreProblemListWithLinks } from "./score-problem-list-with-links";

/** 満貫未満のツモの問題（点数表の抜粋を開け、三麻ならツモの合計の補足が付く） */
function tsumoQuestion(sanma: "tenhou" | undefined): ScoreQuestion {
  for (let seed = 1; seed < 500; seed++) {
    const question = generateValidScoreQuestion({
      sanma,
      rng: mulberry32(seed),
    });
    if (question?.isTsumo && question.answer.han < 4) return question;
  }
  throw new Error("ツモの問題が作れなかった");
}

describe.each([
  ["三麻", "tenhou", "sanma"],
  ["四麻", undefined, "yonma"],
] as const)("%s の答え合わせ", (_label, rule, format) => {
  const question = tsumoQuestion(rule);

  it("止まっている間の答え合わせは、問題の形式で点数表を開き、三麻だけ合計を添える", () => {
    render(<ScoreAnswerReview question={question} questionIndex={0} />);

    expect(screen.queryByText(/^result\.sanma\.tsumo(Ko|Oya)$/) !== null).toBe(
      rule !== undefined,
    );
    fireEvent.click(screen.getByRole("button", { name: "viewScoreTable" }));
    fireEvent.click(screen.getByText(`excerpt:${format}`));
    expect(screen.getByText(`modal:${format}`)).toBeDefined();
  });

  it("結果の問題別一覧も同じ", () => {
    render(
      <ScoreProblemListWithLinks
        results={[toScoreQuestionResult(question, undefined)]}
        translationNamespace="scoreCalculationChallenge"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /No\.1/ }));

    expect(screen.queryByText(/^result\.sanma\.tsumo(Ko|Oya)$/) !== null).toBe(
      rule !== undefined,
    );
    fireEvent.click(screen.getByRole("button", { name: /correctAnswer/ }));
    fireEvent.click(screen.getByText(`excerpt:${format}`));
    expect(screen.getByText(`modal:${format}`)).toBeDefined();
  });
});
