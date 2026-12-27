import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type {
  JudgementResult,
  MachiCellAnswer,
  MachiCellJudgementMode,
  TenpaiScoreQuestion,
} from "@mahjong-scoring/core";
import {
  HaiKind,
  generateValidTenpaiScoreQuestion,
  judgeMachiCellAnswer,
  judgeMachiSelection,
  sortHaiCodes,
} from "@mahjong-scoring/core";
import type { HaiKindId } from "@mahjong-scoring/core";
import { TenpaiScoreResult } from "./tenpai-score-result";
import {
  cellKeyOf,
  listCellRefs,
  type MachiCellRef,
} from "@mahjong-scoring/features/practice/tenpai-score/cell-ref";
import { correctCellAnswerOf } from "@mahjong-scoring/features/practice/tenpai-score/format-cell-answer";
import { generateOrThrow } from "@mahjong-scoring/features/test/generate-or-throw";

vi.mock("next-intl", async () => await import("@/test/intl-mock"));
// 面子分解（features の共有フック）は use-intl から辞書を読む
vi.mock("use-intl", async () => await import("@/test/intl-mock"));
vi.mock("@pai-forge/mahjong-react-ui", () => ({
  Hai: ({ hai }: { hai: number }) => <span data-testid="hai">{hai}</span>,
  Furo: () => <span data-testid="furo" />,
}));

const MODE: MachiCellJudgementMode = {
  requireYaku: false,
  requireHanFu: true,
  exactHan: true,
  requireFuForMangan: false,
  allowDoubleYakuman: false,
};

/**
 * 2 面待ちの出題で、2 つ目の待ちのツモ・ロンを 1 つ目と同じ出題に差し替えた
 * もの。正解と内訳が同じマスを確実に作るため（生成器の出題では待ちごとに
 * 点数が違うことが多い）
 */
function seedTwinQuestion(): TenpaiScoreQuestion {
  return generateOrThrow(() => {
    const question = generateValidTenpaiScoreQuestion();
    if (!question || question.waits.length !== 2) return undefined;
    const [first, second] = question.waits;
    return {
      ...question,
      waits: [first, { ...first, agariHai: second.agariHai }],
    };
  }, 200);
}

/** ロンできない（役なしが正解の）待ちを含む出題 */
function seedNoYakuQuestion(): TenpaiScoreQuestion {
  return generateOrThrow(() => {
    const question = generateValidTenpaiScoreQuestion();
    return question?.waits.some((wait) => wait.ron === undefined)
      ? question
      : undefined;
  }, 300);
}

/** 役なしが正解のマス（ロン） */
function noYakuCellOf(question: TenpaiScoreQuestion): MachiCellRef {
  const wait = question.waits.find((w) => w.ron === undefined);
  if (!wait) throw new Error("役なしの待ちが無い");
  return { agariHai: wait.agariHai, isTsumo: false };
}

const SAME_ANSWER: MachiCellAnswer = {
  kind: "score",
  answer: { han: 1, fu: 30, score: 1000, yakus: [] },
};

/** 回答の行分け（本物の整形は使わず、翻数の行と点数の行にする） */
function formatLinesForTest(answer: MachiCellAnswer): readonly string[] {
  return answer.kind === "score"
    ? [`${answer.answer.han}翻`, `${answer.answer.score ?? "-"}点`]
    : ["役なし"];
}

/**
 * 結果を描く
 *
 * @param selectedMachi - 選んだ待ち牌。渡すとその判定付きで描く（渡さない
 *   ときは「わからない」での開示と同じく判定なし）
 */
function renderResult(
  question: TenpaiScoreQuestion,
  answerOf: (cell: MachiCellRef) => MachiCellAnswer,
  selectedMachi: readonly HaiKindId[] = [],
) {
  const cellAnswers: Record<string, MachiCellAnswer> = {};
  const cellResults: Record<string, JudgementResult> = {};
  for (const cell of listCellRefs(question)) {
    const wait = question.waits.find((w) => w.agariHai === cell.agariHai);
    if (!wait) throw new Error("待ちが無い");
    const answer = answerOf(cell);
    cellAnswers[cellKeyOf(cell)] = answer;
    cellResults[cellKeyOf(cell)] = judgeMachiCellAnswer(
      cell.isTsumo ? wait.tsumo : wait.ron,
      answer,
      MODE,
    );
  }
  render(
    <TenpaiScoreResult
      question={question}
      selectedMachi={selectedMachi}
      machiJudgement={
        selectedMachi.length > 0
          ? judgeMachiSelection(question, selectedMachi)
          : undefined
      }
      cellAnswers={cellAnswers}
      cellResults={cellResults}
      formatAnswerLines={formatLinesForTest}
      requireYaku={false}
      requireHanFu={true}
      exactHan={true}
      requireFuForMangan={false}
      onNext={vi.fn()}
    />,
  );
}

/** 待ち牌の表（あなたの回答 / 正解）の 2 つのセル */
function machiCells() {
  const row = screen.getAllByRole("table")[0].querySelector("tbody tr");
  if (!row) throw new Error("待ち牌の行が無い");
  const [answer, correct] = Array.from(row.querySelectorAll("td"));
  return { answer, correct };
}

/** セルに並ぶ牌種 ID */
function haiIdsIn(cell: Element): readonly number[] {
  return Array.from(cell.querySelectorAll("[data-testid=hai]")).map((el) =>
    Number(el.textContent),
  );
}

/** マスの正解の回答 */
function correctAnswerFor(
  question: TenpaiScoreQuestion,
  cell: MachiCellRef,
): MachiCellAnswer {
  const wait = question.waits.find((w) => w.agariHai === cell.agariHai);
  if (!wait) throw new Error("待ちが無い");
  return correctCellAnswerOf(cell.isTsumo ? wait.tsumo : wait.ron);
}

/** 必ず不正解になる回答（正解の翻を 1 つずらす） */
function wrongAnswerFor(correct: MachiCellAnswer): MachiCellAnswer {
  return correct.kind === "score"
    ? {
        kind: "score",
        answer: { ...correct.answer, han: (correct.answer.han ?? 0) + 1 },
      }
    : SAME_ANSWER;
}

describe("TenpaiScoreResult の待ち牌", () => {
  it("あなたの回答と正解を並べ、余分に選んだ牌と見落とした牌に印を付ける", () => {
    const question = seedTwinQuestion();
    const waits = question.waits.map((wait) => wait.agariHai);
    // 待ちではない牌を 1 つ選び、待ちの 2 つ目を選び落とした回答
    const notAWait = Object.values(HaiKind).find((hai) => !waits.includes(hai));
    if (notAWait === undefined) throw new Error("待ちでない牌が無い");
    renderResult(question, () => SAME_ANSWER, [waits[0], notAWait]);

    const { answer, correct } = machiCells();
    // 回答の列は選んだ牌を牌の順に並べ、正解の列は出題の待ちをすべて出す
    expect(haiIdsIn(answer)).toEqual(sortHaiCodes([waits[0], notAWait]));
    expect(haiIdsIn(correct)).toEqual(waits);

    // 余分な牌は回答の列で赤、見落とした牌は正解の列で緑の破線
    const frameOf = (cell: Element, hai: HaiKindId) =>
      Array.from(cell.querySelectorAll("[data-testid=hai]")).find(
        (el) => Number(el.textContent) === hai,
      )?.parentElement?.className ?? "";
    expect(frameOf(answer, notAWait)).toContain("border-destructive");
    expect(frameOf(answer, waits[0])).toContain("border-success");
    expect(frameOf(correct, waits[1])).toContain("border-dashed");
    expect(frameOf(correct, waits[0])).toContain("border-transparent");

    // 回答の側に不正解の印が付く（全体の正誤を名乗る文は置かない）
    expect(answer.querySelector('[aria-label="incorrect"]')).not.toBeNull();
  });

  it("「わからない」で開示したときは回答の列を未回答にして正解だけを出す", () => {
    const question = seedTwinQuestion();
    renderResult(question, () => SAME_ANSWER);

    const { answer, correct } = machiCells();
    expect(answer.textContent).toBe("result.unanswered");
    expect(haiIdsIn(correct)).toEqual(question.waits.map((w) => w.agariHai));
    expect(correct.querySelector(".border-dashed")).toBeNull();
  });
});

describe("TenpaiScoreResult のタブ", () => {
  it("マスごとにタブを出し、外したマスにだけ不正解の印を付ける", () => {
    const question = seedTwinQuestion();
    const [, target] = listCellRefs(question);
    renderResult(question, (cell) => {
      const correct = correctAnswerFor(question, cell);
      return cellKeyOf(cell) === cellKeyOf(target)
        ? wrongAnswerFor(correct)
        : correct;
    });

    expect(screen.getAllByRole("tab")).toHaveLength(question.waits.length * 2);
    expect(screen.getAllByRole("tab", { name: /incorrect/ })).toHaveLength(1);
  });

  it("タブに正解の点数を行ごとに添え、読み上げ名にも含める", () => {
    const question = seedTwinQuestion();
    const cells = listCellRefs(question);
    renderResult(question, () => SAME_ANSWER);

    const tabs = screen.getAllByRole("tab");
    for (const [i, tab] of tabs.entries()) {
      const lines = formatLinesForTest(correctAnswerFor(question, cells[i]));
      const spans = Array.from(tab.querySelectorAll("span")).map(
        (span) => span.textContent,
      );
      for (const line of lines) {
        expect(spans).toContain(line);
        expect(tab.getAttribute("aria-label")).toContain(line);
      }
    }
  });

  it("タブを押すと内訳がそのタブのものに変わる", () => {
    const question = seedTwinQuestion();
    renderResult(question, (cell) => correctAnswerFor(question, cell));

    const tabs = screen.getAllByRole("tab");
    expect(tabs[0].getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tabpanel").getAttribute("aria-labelledby")).toBe(
      tabs[0].id,
    );

    fireEvent.click(tabs[2]);
    expect(tabs[0].getAttribute("aria-selected")).toBe("false");
    expect(tabs[2].getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tabpanel").getAttribute("aria-labelledby")).toBe(
      tabs[2].id,
    );
  });

  it("役なしのマスも同じ形の表で出し、点数で答えた誤答は行ごとに ✗ が付く", () => {
    const question = seedNoYakuQuestion();
    const target = noYakuCellOf(question);
    renderResult(question, (cell) =>
      cellKeyOf(cell) === cellKeyOf(target)
        ? SAME_ANSWER
        : correctAnswerFor(question, cell),
    );

    const tabs = screen.getAllByRole("tab");
    const targetTab =
      tabs[
        listCellRefs(question).findIndex(
          (cell) => cellKeyOf(cell) === cellKeyOf(target),
        )
      ];
    fireEvent.click(targetTab);

    const panel = screen.getByRole("tabpanel");
    const table = within(panel).getByRole("table");
    // 見出しは結果表と同じ「あなたの回答 / 正解」
    expect(within(table).getByText("result.headers.answer")).toBeDefined();
    expect(within(table).getByText("result.headers.correct")).toBeDefined();
    // 正解の翻数の行は「役なし」、翻・符・点数の回答にはそれぞれ ✗
    expect(within(table).getAllByText("cells.noYakuShort")).toHaveLength(1);
    expect(
      within(table).getAllByRole("img", { name: "incorrect" }),
    ).toHaveLength(3);
    expect(within(panel).getByText("result.noYakuDetail")).toBeDefined();
  });

  it("役なしと正しく答えたマスは翻数の行に ✓ が付き、他の行は未回答の印になる", () => {
    const question = seedNoYakuQuestion();
    renderResult(question, (cell) => correctAnswerFor(question, cell));
    const target = noYakuCellOf(question);
    fireEvent.click(
      screen.getAllByRole("tab")[
        listCellRefs(question).findIndex(
          (cell) => cellKeyOf(cell) === cellKeyOf(target),
        )
      ],
    );

    const table = within(screen.getByRole("tabpanel")).getByRole("table");
    expect(within(table).getAllByRole("img", { name: "correct" })).toHaveLength(
      1,
    );
    expect(within(table).getAllByText("result.unanswered")).toHaveLength(2);
  });

  it("矢印キーで隣のタブへ移り、端では反対の端へ回る", () => {
    const question = seedTwinQuestion();
    renderResult(question, (cell) => correctAnswerFor(question, cell));

    const tabs = screen.getAllByRole("tab");
    fireEvent.keyDown(tabs[0], { key: "ArrowRight" });
    expect(tabs[1].getAttribute("aria-selected")).toBe("true");

    fireEvent.keyDown(tabs[1], { key: "ArrowLeft" });
    fireEvent.keyDown(tabs[0], { key: "ArrowLeft" });
    expect(tabs[tabs.length - 1].getAttribute("aria-selected")).toBe("true");
  });
});
