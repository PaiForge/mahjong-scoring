import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as core from "@mahjong-scoring/core";
// 牌を描くので TileImageProvider で包む render を使う
import { render } from "@/test/tile-image-render";
import { setSearchParams } from "@/test/navigation-mock";

import "@/test/training-view-mocks";

vi.mock("use-intl", async () => await import("@/test/intl-mock"));
vi.mock("@mahjong-scoring/core", async (importOriginal) => {
  const actual = await importOriginal<typeof core>();
  return {
    ...actual,
    generateValidScoreQuestion: vi.fn(actual.generateValidScoreQuestion),
    generateJantouFuQuestion: vi.fn(actual.generateJantouFuQuestion),
    generateMachiFuQuestion: vi.fn(actual.generateMachiFuQuestion),
    generateMentsuFuQuestion: vi.fn(actual.generateMentsuFuQuestion),
    generateMentsuJantouFuQuestion: vi.fn(
      actual.generateMentsuJantouFuQuestion,
    ),
    generateTotalFuQuestionInRange: vi.fn(
      actual.generateTotalFuQuestionInRange,
    ),
    generateYakuQuestionInRange: vi.fn(actual.generateYakuQuestionInRange),
    generateYakuHanQuestion: vi.fn(actual.generateYakuHanQuestion),
  };
});

import { ScoreCalculationBoard } from "../score-calculation/_components/score-calculation-board";
import { ManganScoreCalculationBoard } from "../mangan-score-calculation/_components/mangan-score-calculation-board";
import { JantouFuTrainingView } from "../jantou-fu/_components/jantou-fu-training-view";
import { MachiFuTrainingView } from "../machi-fu/_components/machi-fu-training-view";
import { MentsuFuTrainingView } from "../mentsu-fu/_components/mentsu-fu-training-view";
import { MentsuJantouFuTrainingView } from "../mentsu-jantou-fu/_components/mentsu-jantou-fu-training-view";
import { TotalFuTrainingView } from "../total-fu/_components/total-fu-training-view";
import { YakuTrainingView } from "../yaku/_components/yaku-training-view";
import { YakuHanTrainingView } from "../yaku-han/_components/yaku-han-training-view";
import { HanCountBoardFromQuery } from "../han-count/_components/han-count-board-from-query";

/**
 * 三麻の指定が、練習の盤面で出題の条件まで届くこと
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

/**
 * 符・役の練習は、三麻の局面を問題に持たないもの（雀頭・待ち・面子・役の翻数）が
 * あるので、生成器へ渡った引数で見る。出題範囲と形式を読む境界を画面が持つ練習が
 * あるため、盤面ではなくトレーニングの画面から描く。
 */
const FU_YAKU_VIEWS = [
  ["雀頭の符", JantouFuTrainingView, core.generateJantouFuQuestion],
  ["待ちの符", MachiFuTrainingView, core.generateMachiFuQuestion],
  ["面子の符", MentsuFuTrainingView, core.generateMentsuFuQuestion],
  [
    "面子と雀頭の符",
    MentsuJantouFuTrainingView,
    core.generateMentsuJantouFuQuestion,
  ],
  ["手牌の合計符", TotalFuTrainingView, core.generateTotalFuQuestionInRange],
  ["役の選択", YakuTrainingView, core.generateYakuQuestionInRange],
  ["役の翻数", YakuHanTrainingView, core.generateYakuHanQuestion],
] as const;

describe.each(FU_YAKU_VIEWS)(
  "%s の画面と ?table=",
  (_label, View, generate) => {
    /** 生成器に渡った引数に、三麻のルールの名前があるか */
    const passedRules = () =>
      vi
        .mocked(generate)
        .mock.calls.map((args) =>
          core.SANMA_RULE_IDS.find((rule) =>
            JSON.stringify(args).includes(`"${rule}"`),
          ),
        );

    beforeEach(() => {
      vi.mocked(generate).mockClear();
      // 役の一覧は出題ごとに先頭へ戻す。jsdom は要素の scrollTo を持たない
      Element.prototype.scrollTo = vi.fn();
    });

    it.each([
      ["table=sanma-tenhou", "tenhou"],
      ["table=sanma-mahjong-soul", "mahjongSoul"],
      ["", undefined],
    ])("%s で %s の問題を出す", (search, rule) => {
      setSearchParams(search);
      render(<View />);
      const rules = passedRules();
      expect(rules.length).toBeGreaterThan(0);
      expect(new Set(rules)).toEqual(new Set([rule]));
    });
  },
);
