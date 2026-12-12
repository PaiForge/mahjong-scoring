import {
  DEFAULT_RULE_SETTINGS,
  DEFAULT_SCORE_JUDGEMENT_MODE,
} from "@mahjong-scoring/core";
import type { TenpaiScoreQuestion } from "@mahjong-scoring/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { listCellRefs } from "./cell-ref";
import { createTenpaiScoreStore } from "./use-tenpai-score-store";

/**
 * 聴牌形の生成には必ず失敗させる出題条件が無いため、生成器だけ失敗に
 * 差し替えられるようにする（既定は本物を呼ぶ）
 */
const generator = vi.hoisted(() => ({ forceFailure: false }));

vi.mock("@mahjong-scoring/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@mahjong-scoring/core")>();
  return {
    ...actual,
    generateValidTenpaiScoreQuestion: (
      ...args: Parameters<typeof actual.generateValidTenpaiScoreQuestion>
    ) =>
      generator.forceFailure
        ? undefined
        : actual.generateValidTenpaiScoreQuestion(...args),
  };
});

afterEach(() => {
  generator.forceFailure = false;
  vi.restoreAllMocks();
});

describe("聴牌形の点数計算のストアの採用通知", () => {
  it("問題を作れたら、ストアに入れた問題で 1 回だけ通知する", () => {
    const adopted: TenpaiScoreQuestion[] = [];
    const store = createTenpaiScoreStore(
      () => DEFAULT_RULE_SETTINGS,
      (question) => adopted.push(question),
    );

    store.getState().generateNewQuestion();

    const current = store.getState().currentQuestion;
    expect(current).toBeDefined();
    expect(adopted).toEqual([current]);
  });

  it("生成に失敗したら通知しない", () => {
    generator.forceFailure = true;
    const onQuestionAdopted = vi.fn();
    const store = createTenpaiScoreStore(
      () => DEFAULT_RULE_SETTINGS,
      onQuestionAdopted,
    );

    store.getState().generateNewQuestion();

    expect(store.getState().generationFailed).toBe(true);
    expect(onQuestionAdopted).not.toHaveBeenCalled();
  });

  it("setQuestion（設定画面へ戻る前のクリアを含む）では通知しない", () => {
    const onQuestionAdopted = vi.fn();
    const store = createTenpaiScoreStore(
      () => DEFAULT_RULE_SETTINGS,
      onQuestionAdopted,
    );
    store.getState().generateNewQuestion();
    const generated = store.getState().currentQuestion;
    onQuestionAdopted.mockClear();

    store.getState().setQuestion(undefined);
    store.getState().setQuestion(generated);

    expect(onQuestionAdopted).not.toHaveBeenCalled();
  });

  it("applyPracticeQuery では通知しない", () => {
    const onQuestionAdopted = vi.fn();
    const store = createTenpaiScoreStore(
      () => DEFAULT_RULE_SETTINGS,
      onQuestionAdopted,
    );

    store.getState().applyPracticeQuery("variant=all", { includeFuro: false });

    expect(onQuestionAdopted).not.toHaveBeenCalled();
  });

  it("通知が投げても問題はストアに入り、例外は外へ出ない", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const store = createTenpaiScoreStore(
      () => DEFAULT_RULE_SETTINGS,
      () => {
        throw new Error("boom");
      },
    );

    expect(() => store.getState().generateNewQuestion()).not.toThrow();

    expect(store.getState().currentQuestion).toBeDefined();
    expect(store.getState().generationFailed).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("通知を渡さなくても出題できる（既存の呼び出しは引数 1 つのまま）", () => {
    const store = createTenpaiScoreStore(() => DEFAULT_RULE_SETTINGS);

    store.getState().generateNewQuestion();

    expect(store.getState().currentQuestion).toBeDefined();
  });
});

describe("聴牌形のマスの入力のやり直し（解答中に答え方を切り替えたとき）", () => {
  /** 待ちを正しく答えてマスの段階へ進め、先頭のマスに 1 つ当てはめ、次のマスを選択中にした盤面 */
  function cellsInProgress() {
    const store = createTenpaiScoreStore(() => DEFAULT_RULE_SETTINGS);
    store.getState().generateNewQuestion();
    const question = store.getState().currentQuestion!;
    for (const wait of question.waits) {
      store.getState().toggleMachi(wait.agariHai);
    }
    store.getState().submitMachi();
    store.getState().proceedToCells();
    const [first] = listCellRefs(question);
    store.getState().toggleCell(first);
    store.getState().assignAnswer({ kind: "noYaku" });
    return store;
  }

  it("当てはめたマスと選択中のマスを消し、ツモ・ロン両方の回答欄を作り直す", () => {
    const store = cellsInProgress();
    const before = store.getState();
    expect(Object.keys(before.cellAnswers)).toHaveLength(1);

    store.getState().resetCellAnswers();

    const after = store.getState();
    expect(after.phase).toBe("cells");
    expect(after.cellAnswers).toEqual({});
    expect(after.selectedCells).toEqual([]);
    expect(after.draftSeq).toEqual({
      tsumo: before.draftSeq.tsumo + 1,
      ron: before.draftSeq.ron + 1,
    });
  });

  it("成績・待ちの判定・問題には触らない", () => {
    const store = cellsInProgress();
    const before = store.getState();

    store.getState().resetCellAnswers();

    const after = store.getState();
    expect(after.currentQuestion).toBe(before.currentQuestion);
    expect(after.machiJudgement).toBe(before.machiJudgement);
    expect(after.stats).toBe(before.stats);
    expect(after.questionSeq).toBe(before.questionSeq);
  });

  it("マスの段階の外（待ちの段階・答え合わせ中）では何もしない", () => {
    const store = createTenpaiScoreStore(() => DEFAULT_RULE_SETTINGS);
    store.getState().generateNewQuestion();
    const machi = store.getState();
    store.getState().resetCellAnswers();
    expect(store.getState()).toBe(machi);

    const answered = cellsInProgress();
    answered.getState().submitCells(DEFAULT_SCORE_JUDGEMENT_MODE);
    const result = answered.getState();
    expect(result.phase).toBe("result");
    answered.getState().resetCellAnswers();
    expect(answered.getState()).toBe(result);
  });
});
