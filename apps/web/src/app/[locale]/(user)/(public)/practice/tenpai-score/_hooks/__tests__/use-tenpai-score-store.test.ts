// @vitest-environment jsdom
import { correctAnswerOf } from "@mahjong-scoring/core/test/score-answer";
import { beforeEach, describe, expect, it } from "vitest";
import type {
  MachiCellAnswer,
  MachiCellJudgementMode,
  UserAnswer,
} from "@mahjong-scoring/core";
import {
  generateValidTenpaiScoreQuestion,
  machiCellKey,
} from "@mahjong-scoring/core";

import {
  cellKeyOf,
  listCellRefs,
  type MachiCellRef,
} from "@mahjong-scoring/features/practice/tenpai-score/cell-ref";
import { useTenpaiScoreStore } from "../use-tenpai-score-store";

const MODE: MachiCellJudgementMode = {
  requireYaku: false,
  requireHanFu: true,
  exactHan: true,
  requireFuForMangan: false,
  allowDoubleYakuman: false,
};

/** 各テストで出題済みの状態を作る（生成器は core の実物を使う） */
function seedQuestion() {
  const question = generateValidTenpaiScoreQuestion();
  if (!question) throw new Error("問題を生成できなかった");
  useTenpaiScoreStore.getState().setQuestion(question);
  return question;
}

/**
 * マス 1 つに回答を当てはめる
 *
 * 当てはめると次の未回答のマスが自動で選択されるので、そのマスを回答する
 * ときは押さない（押すと選択から外れてしまう）。
 */
function answerCell(cell: MachiCellRef, answer: MachiCellAnswer) {
  const { selectedCells, toggleCell } = useTenpaiScoreStore.getState();
  const isOnlySelection =
    selectedCells.length === 1 &&
    cellKeyOf(selectedCells[0]) === cellKeyOf(cell);
  if (!isOnlySelection) toggleCell(cell);
  useTenpaiScoreStore.getState().assignAnswer(answer);
}

/** 待ちを正解して点数の回答へ進む */
function answerMachiCorrectly() {
  const question = seedQuestion();
  const store = useTenpaiScoreStore.getState();
  for (const wait of question.waits) store.toggleMachi(wait.agariHai);
  useTenpaiScoreStore.getState().submitMachi();
  useTenpaiScoreStore.getState().proceedToCells();
  return question;
}

describe("useTenpaiScoreStore", () => {
  beforeEach(() => {
    useTenpaiScoreStore.getState().setQuestion(undefined);
    useTenpaiScoreStore.setState({ stats: { total: 0, correct: 0 } });
  });

  it("待ちを回答すると判定が付き、進むまで段階は変わらない", () => {
    const question = seedQuestion();
    const store = useTenpaiScoreStore.getState();
    store.toggleMachi(question.waits[0].agariHai);
    useTenpaiScoreStore.getState().submitMachi();

    const state = useTenpaiScoreStore.getState();
    expect(state.phase).toBe("machi");
    expect(state.machiJudgement).toBeDefined();
    // 判定後は選択を変えられない
    state.toggleMachi(question.waits[1].agariHai);
    expect(useTenpaiScoreStore.getState().selectedMachi).toEqual([
      question.waits[0].agariHai,
    ]);

    useTenpaiScoreStore.getState().proceedToCells();
    expect(useTenpaiScoreStore.getState().phase).toBe("cells");
  });

  it("マスの選択は同じ列（ツモ / ロン）に限る", () => {
    const question = answerMachiCorrectly();
    const [first, second] = question.waits;
    const store = useTenpaiScoreStore.getState();

    store.toggleCell({ agariHai: first.agariHai, isTsumo: true });
    useTenpaiScoreStore
      .getState()
      .toggleCell({ agariHai: second.agariHai, isTsumo: true });
    expect(useTenpaiScoreStore.getState().selectedCells).toHaveLength(2);

    // 別の列を押すと選択がそちらへ移る
    useTenpaiScoreStore
      .getState()
      .toggleCell({ agariHai: first.agariHai, isTsumo: false });
    expect(useTenpaiScoreStore.getState().selectedCells).toEqual([
      { agariHai: first.agariHai, isTsumo: false },
    ]);
  });

  it("1 つの回答を選択中のマスすべてに当てはめ、回答済みのマスを押しても回答は残り、当てはめ直すと置き換わる", () => {
    const question = answerMachiCorrectly();
    for (const wait of question.waits) {
      useTenpaiScoreStore
        .getState()
        .toggleCell({ agariHai: wait.agariHai, isTsumo: true });
    }
    const answer: UserAnswer = { han: 1, fu: 30, score: 1000, yakus: [] };
    useTenpaiScoreStore.getState().assignAnswer({ kind: "score", answer });

    let state = useTenpaiScoreStore.getState();
    // 当てはめた後は未回答の先頭（ロンの 1 行目）が続けて回答中になる
    expect(state.selectedCells).toEqual([
      { agariHai: question.waits[0].agariHai, isTsumo: false },
    ]);
    for (const wait of question.waits) {
      expect(state.cellAnswers[machiCellKey(wait.agariHai, true)]).toEqual({
        kind: "score",
        answer,
      });
    }

    // 回答済みを押す → 選択に入るだけで回答はそのまま（誤タップで消えない）
    const cell = { agariHai: question.waits[0].agariHai, isTsumo: true };
    state.toggleCell(cell);
    state = useTenpaiScoreStore.getState();
    expect(state.cellAnswers[machiCellKey(cell.agariHai, true)]).toEqual({
      kind: "score",
      answer,
    });
    expect(state.selectedCells).toEqual([cell]);

    // もう一度押すと選択が外れ、回答は変わらない
    state.toggleCell(cell);
    state = useTenpaiScoreStore.getState();
    expect(state.selectedCells).toEqual([]);
    expect(state.cellAnswers[machiCellKey(cell.agariHai, true)]).toEqual({
      kind: "score",
      answer,
    });

    // 選び直して当てはめると置き換わる
    const replaced: UserAnswer = { han: 2, fu: 40, score: 2600, yakus: [] };
    state.toggleCell(cell);
    useTenpaiScoreStore
      .getState()
      .assignAnswer({ kind: "score", answer: replaced });
    state = useTenpaiScoreStore.getState();
    expect(state.cellAnswers[machiCellKey(cell.agariHai, true)]).toEqual({
      kind: "score",
      answer: replaced,
    });
  });

  it("当てはめると未回答のマスの先頭が続けて回答中になり、埋まりきると選択は空に戻る", () => {
    const question = answerMachiCorrectly();
    const answer: UserAnswer = { han: 1, fu: 30, score: 1000, yakus: [] };

    // ツモ列をまとめて当てはめる → 残りはロン列。その先頭へ移る
    for (const wait of question.waits) {
      useTenpaiScoreStore
        .getState()
        .toggleCell({ agariHai: wait.agariHai, isTsumo: true });
    }
    useTenpaiScoreStore.getState().assignAnswer({ kind: "score", answer });
    expect(useTenpaiScoreStore.getState().selectedCells).toEqual([
      { agariHai: question.waits[0].agariHai, isTsumo: false },
    ]);

    // ロンを 1 行ずつ当てはめる → そのつど次の行へ移り、最後は空に戻る
    for (const [i, wait] of question.waits.entries()) {
      expect(useTenpaiScoreStore.getState().selectedCells).toEqual([
        { agariHai: wait.agariHai, isTsumo: false },
      ]);
      useTenpaiScoreStore.getState().assignAnswer({ kind: "noYaku" });
      const rest = question.waits[i + 1];
      expect(useTenpaiScoreStore.getState().selectedCells).toEqual(
        rest ? [{ agariHai: rest.agariHai, isTsumo: false }] : [],
      );
    }
  });

  it("当てはめた列の回答欄だけ作り直す連番が増える", () => {
    const question = answerMachiCorrectly();
    const answer: UserAnswer = { han: 1, fu: 30, score: 1000, yakus: [] };
    const before = useTenpaiScoreStore.getState().draftSeq;

    useTenpaiScoreStore
      .getState()
      .toggleCell({ agariHai: question.waits[0].agariHai, isTsumo: false });
    useTenpaiScoreStore.getState().assignAnswer({ kind: "score", answer });

    expect(useTenpaiScoreStore.getState().draftSeq).toEqual({
      tsumo: before.tsumo,
      ron: before.ron + 1,
    });
  });

  it("待ちも全マスも正解なら正解として数える", () => {
    const question = answerMachiCorrectly();
    for (const cell of listCellRefs(question)) {
      const wait = question.waits.find((w) => w.agariHai === cell.agariHai);
      if (!wait) throw new Error("待ちが無い");
      const cellQuestion = cell.isTsumo ? wait.tsumo : wait.ron;
      answerCell(
        cell,
        cellQuestion
          ? { kind: "score", answer: correctAnswerOf(cellQuestion) }
          : { kind: "noYaku" },
      );
    }
    useTenpaiScoreStore.getState().submitCells(MODE);

    const state = useTenpaiScoreStore.getState();
    expect(state.phase).toBe("result");
    expect(state.isAllCorrect).toBe(true);
    expect(state.stats).toEqual({ total: 1, correct: 1 });
    expect(Object.keys(state.cellResults ?? {})).toHaveLength(
      question.waits.length * 2,
    );
  });

  it("待ちを外していれば、全マス正解でも不正解として数える", () => {
    const question = seedQuestion();
    useTenpaiScoreStore.getState().toggleMachi(question.waits[0].agariHai);
    useTenpaiScoreStore.getState().submitMachi();
    useTenpaiScoreStore.getState().proceedToCells();
    for (const cell of listCellRefs(question)) {
      const wait = question.waits.find((w) => w.agariHai === cell.agariHai);
      if (!wait) throw new Error("待ちが無い");
      const cellQuestion = cell.isTsumo ? wait.tsumo : wait.ron;
      answerCell(
        cell,
        cellQuestion
          ? { kind: "score", answer: correctAnswerOf(cellQuestion) }
          : { kind: "noYaku" },
      );
    }
    useTenpaiScoreStore.getState().submitCells(MODE);

    const state = useTenpaiScoreStore.getState();
    expect(state.isAllCorrect).toBe(false);
    expect(state.stats).toEqual({ total: 1, correct: 0 });
  });

  it("「わからない」は無回答のまま答え合わせへ進み、統計は変えない", () => {
    seedQuestion();
    useTenpaiScoreStore.getState().revealAnswer();

    const state = useTenpaiScoreStore.getState();
    expect(state.phase).toBe("result");
    expect(state.cellResults).toBeUndefined();
    expect(state.machiJudgement).toBeUndefined();
    expect(state.stats).toEqual({ total: 0, correct: 0 });
  });

  it("次の問題へ進むと入力はすべて初期化される", () => {
    const question = answerMachiCorrectly();
    useTenpaiScoreStore
      .getState()
      .toggleCell({ agariHai: question.waits[0].agariHai, isTsumo: false });
    useTenpaiScoreStore.getState().assignAnswer({ kind: "noYaku" });
    useTenpaiScoreStore.getState().generateNewQuestion();

    const state = useTenpaiScoreStore.getState();
    expect(state.currentQuestion).not.toBe(question);
    expect(state.phase).toBe("machi");
    expect(state.selectedMachi).toEqual([]);
    expect(state.machiJudgement).toBeUndefined();
    expect(state.cellAnswers).toEqual({});
    expect(state.cellResults).toBeUndefined();
  });

  it("setQuestion(undefined) は失敗扱いにしない（設定画面へ戻る前のクリア）", () => {
    useTenpaiScoreStore.setState({ generationFailed: true });
    useTenpaiScoreStore.getState().setQuestion(undefined);
    expect(useTenpaiScoreStore.getState().generationFailed).toBe(false);
  });
});

describe("useTenpaiScoreStore applyPracticeQuery", () => {
  beforeEach(() => {
    useTenpaiScoreStore.getState().setQuestion(undefined);
  });

  it("条件・成績・問題・適用済みクエリを 1 つの操作で入れ替える（生成はしない）", () => {
    seedQuestion();
    useTenpaiScoreStore.setState({
      stats: { total: 3, correct: 1 },
      generationFailed: true,
    });

    useTenpaiScoreStore
      .getState()
      .applyPracticeQuery("roles=oya", { includeChild: false });

    const state = useTenpaiScoreStore.getState();
    expect(state.appliedQuery).toBe("roles=oya");
    expect(state.options.includeChild).toBe(false);
    expect(state.options.includeFuro).toBe(true);
    expect(state.stats).toEqual({ total: 0, correct: 0 });
    expect(state.currentQuestion).toBeUndefined();
    expect(state.generationFailed).toBe(false);
    expect(state.phase).toBe("machi");
  });

  it("「開始」のクリア（setQuestion(undefined)）で適用済みクエリも消える", () => {
    useTenpaiScoreStore.getState().applyPracticeQuery("", {});
    useTenpaiScoreStore.getState().setQuestion(undefined);
    expect(useTenpaiScoreStore.getState().appliedQuery).toBeUndefined();
  });
});
