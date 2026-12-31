import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as core from "@mahjong-scoring/core";
// 牌を描くので TileImageProvider で包む render を使う
import { render } from "@/test/tile-image-render";
import { setSearchParams } from "@/test/navigation-mock";

vi.mock("next-intl", async () => await import("@/test/intl-mock"));
vi.mock("use-intl", async () => await import("@/test/intl-mock"));
vi.mock("next/navigation", async () => await import("@/test/navigation-mock"));
vi.mock("@mahjong-scoring/core", async (importOriginal) => {
  const actual = await importOriginal<typeof core>();
  return {
    ...actual,
    generateValidScoreQuestion: vi.fn(actual.generateValidScoreQuestion),
  };
});

import { ScoreCalculationBoard } from "../score-calculation/_components/score-calculation-board";
import { ManganScoreCalculationBoard } from "../mangan-score-calculation/_components/mangan-score-calculation-board";
import { HanCountBoardFromQuery } from "../han-count/_components/han-count-board-from-query";

/**
 * 三麻の指定が、3 つの練習の盤面で出題の条件まで届くこと
 *
 * 盤面が作る問題はチャレンジ・トレーニングで同じ部品を通る。ここでは URL の
 * `?table=` が問題のルールになること、指定なしが四麻のままであることを見る。
 */
const BOARDS = [
  ["点数即答", ScoreCalculationBoard],
  ["満貫以上の点数計算", ManganScoreCalculationBoard],
  ["翻数即答", HanCountBoardFromQuery],
] as const;

/** 盤面が作った問題（最初の 1 問） */
function firstQuestion(): core.ScoreQuestion {
  const question = vi
    .mocked(core.generateValidScoreQuestion)
    .mock.results.map((result): unknown => result.value)
    .find((value) => value !== undefined);
  if (question === undefined) throw new Error("出題が無い");
  return question as core.ScoreQuestion;
}

describe.each(BOARDS)("%s の盤面と ?table=", (_label, Board) => {
  beforeEach(() => {
    vi.mocked(core.generateValidScoreQuestion).mockClear();
  });

  it.each([
    ["チャレンジ", false],
    ["トレーニング", true],
  ])("%s: 三麻の指定で、そのルールの問題を出す", (_mode, isTraining) => {
    setSearchParams("table=sanma-tenhou");
    render(
      <Board
        showFeedback={false}
        isTraining={isTraining}
        onAnswer={() => undefined}
      />,
    );
    expect(firstQuestion().sanma?.rule).toBe("tenhou");
    expect(screen.queryByText("generating")).toBeNull();
  });

  it("指定なしは四麻の問題を出す", () => {
    setSearchParams("");
    render(<Board showFeedback={false} onAnswer={() => undefined} />);
    expect(firstQuestion().sanma).toBeUndefined();
  });
});
