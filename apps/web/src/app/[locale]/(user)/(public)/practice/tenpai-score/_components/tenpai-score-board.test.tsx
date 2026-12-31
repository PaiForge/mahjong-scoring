import { relatedPracticeHref } from "@mahjong-scoring/features/practice/related-practice";
import { tenpaiArchiveRequestOf } from "@mahjong-scoring/features/practice/archive/archive-request";
import {
  act,
  cleanup,
  fireEvent,
  screen,
  within,
} from "@testing-library/react";
// 牌を描くので TileImageProvider で包む render を使う
import { render } from "@/test/tile-image-render";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDisplaySettingsStore } from "@/app/_hooks/use-display-settings-store";
import type { TenpaiScoreQuestion } from "@mahjong-scoring/core";
import { isOya } from "@mahjong-scoring/core";
import type { PinnedProblem } from "../../agari-score/_components/agari-score-board";

vi.mock("next/navigation", async () => await import("@/test/navigation-mock"));
vi.mock("next-intl", async () => await import("@/test/intl-mock"));
// 答え合わせの面子分解は features の共有フックが use-intl から辞書を読む
vi.mock("use-intl", async () => await import("@/test/intl-mock"));
// 盤面は手牌の見せ方を決める Provider の中にある。Provider がログイン状態を読む
vi.mock(
  "@/app/_contexts/auth-context",
  async () => await import("@/test/auth-context-mock"),
);
vi.mock(
  "../../_actions/begin-practice-question",
  async () => await import("@/test/begin-practice-question-mock"),
);

const { beginPracticeQuestion, peekPracticeQuota } =
  await import("@/test/begin-practice-question-mock");
const { TenpaiScoreBoard } = await import("./tenpai-score-board");
const { useTenpaiScoreStore } =
  await import("../_hooks/use-tenpai-score-store");
const { useTenpaiScoreSettingsStore } =
  await import("../_hooks/use-tenpai-score-settings-store");
const { cellKeyOf } =
  await import("@mahjong-scoring/features/practice/tenpai-score/cell-ref");
const { useTrainingSettingsStore } =
  await import("@/app/_hooks/use-training-settings-store");
const { _resetPracticeQuota } = await import("../../_hooks/use-practice-quota");
const { routerPush, setSearchParams } = await import("@/test/navigation-mock");

/**
 * 盤面を mount し、待ちを正解して点数の回答（cells）まで進める。
 * 回答欄の振る舞いを翻数・符の欄で確かめるため、翻数と符も答える設定で開く
 * （答え方はクエリではなく保存した設定ストアから読む）
 */
async function visitCells() {
  useTenpaiScoreSettingsStore.setState({
    requireYaku: false,
    requireHanFu: true,
    exactHan: false,
    requireFuForMangan: false,
  });
  setSearchParams("");
  await act(async () => {
    render(<TenpaiScoreBoard />);
  });
  const store = useTenpaiScoreStore.getState();
  const question = store.currentQuestion;
  if (!question) throw new Error("問題が無い");
  act(() => {
    for (const wait of question.waits) store.toggleMachi(wait.agariHai);
    useTenpaiScoreStore.getState().submitMachi();
    useTenpaiScoreStore.getState().proceedToCells();
  });
  return question;
}

/**
 * 盤面を mount し、待ちが minWaits 面以上（子の出題に限るなら koOnly）の
 * 問題で点数の回答（cells）まで進める
 *
 * 条件に合う問題は盤面を外した状態で作り直し、合うものが出てから mount し直す
 * （盤面を離れて戻ってきた経路で、解答中の問題を引き継ぐ）。作り直しの回数は
 * 乱数次第（子の 3 面待ち以上は数回〜十数回）で、盤面を mount したまま作り直すと
 * 1 回ごとに盤面全体を描き直すため、並列の全体実行の負荷で 5 秒の上限を超えていた
 */
async function visitCellsWithWaits(minWaits: number, koOnly = false) {
  const first = await visitCells();
  const fits = (q: TenpaiScoreQuestion) =>
    q.waits.length >= minWaits && (!koOnly || !isOya(q.jikaze));
  if (fits(first)) return first;

  cleanup();
  for (let i = 0; i < 100; i++) {
    useTenpaiScoreStore.getState().generateNewQuestion();
    const q = useTenpaiScoreStore.getState().currentQuestion;
    if (q && fits(q)) break;
  }
  const question = useTenpaiScoreStore.getState().currentQuestion;
  if (!question || !fits(question)) {
    throw new Error(`${minWaits} 面待ち以上の問題を作れなかった`);
  }
  const store = useTenpaiScoreStore.getState();
  for (const wait of question.waits) store.toggleMachi(wait.agariHai);
  useTenpaiScoreStore.getState().submitMachi();
  useTenpaiScoreStore.getState().proceedToCells();

  await act(async () => {
    render(<TenpaiScoreBoard />);
  });
  // 戻ってきた経路で問題を引き継げていなければ、以降の検証の前提が崩れる
  const resumed = useTenpaiScoreStore.getState();
  if (resumed.currentQuestion !== question || resumed.phase !== "cells") {
    throw new Error("作り直した問題を盤面が引き継がなかった");
  }
  return question;
}

/** 表の n 行目（1 = 1 つ目の待ち。0 は見出し行）のマス（ツモ・ロンの順） */
function rowCells(index: number) {
  const row = screen.getAllByRole("row")[index];
  return Array.from(row.querySelectorAll("button"));
}

/** 表の 1 行目のマス（ツモ・ロンの順） */
function firstRowCells() {
  return rowCells(1);
}

/**
 * 見えている回答欄の select をラベルで引く。欄はツモ・ロンの 2 つが hidden で
 * 常に mount されているので、hidden の外にあるものだけを引く
 */
function visibleSelects(label: string) {
  return screen
    .getAllByLabelText(label)
    .filter((el) => el.closest("[hidden]") === null) as HTMLSelectElement[];
}
function visibleHanSelects() {
  return visibleSelects("form.labels.han");
}
function visibleSelect(label: string) {
  const [select, ...rest] = visibleSelects(label);
  if (!select || rest.length > 0)
    throw new Error("見えている回答欄が 1 つでない");
  return select;
}
function hanSelect() {
  return visibleSelect("form.labels.han");
}

const submitButton = () => screen.getByRole("button", { name: "cells.submit" });

// このファイルは select の入力方式を検査する（タイルは score-tile-picker.test.tsx）
beforeEach(() => {
  useDisplaySettingsStore.setState({ scoreInput: "select" });
});

describe("TenpaiScoreBoard の回答欄", () => {
  beforeEach(() => {
    cleanup();
    useTenpaiScoreStore.getState().setQuestion(undefined);
  });

  it("マスを選ぶまで回答欄は見えず、選んでいる間は「回答する」を押せない", async () => {
    await visitCells();
    expect(visibleHanSelects()).toHaveLength(0);

    fireEvent.click(firstRowCells()[0]);
    expect(hanSelect()).toBeDefined();
    expect(submitButton().hasAttribute("disabled")).toBe(true);
    expect(screen.getByText("cells.remaining")).toBeDefined();
  });

  it("当てはめると同じ列の次の未回答のマスが続けて回答中になり、欄が入れ替わらない", async () => {
    const question = await visitCells();

    fireEvent.click(firstRowCells()[0]);
    act(() => {
      useTenpaiScoreStore.getState().assignAnswer({
        kind: "score",
        answer: {
          han: 2,
          fu: 30,
          scoreFromKo: 500,
          scoreFromOya: 1000,
          yakus: [],
        },
      });
    });

    // 2 行目のツモ（同じ列の次の未回答）が回答中になり、ツモの欄が出たまま
    expect(useTenpaiScoreStore.getState().selectedCells).toEqual([
      { agariHai: question.waits[1].agariHai, isTsumo: true },
    ]);
    expect(rowCells(2)[0].getAttribute("aria-pressed")).toBe("true");
    expect(visibleHanSelects()).toHaveLength(1);
  });

  it("選択を解いても入力は残り、選び直すと同じ入力のまま欄が戻る", async () => {
    await visitCells();
    const [tsumo] = firstRowCells();

    fireEvent.click(tsumo);
    fireEvent.change(hanSelect(), { target: { value: "2" } });

    // 解く（誤タップ）→ 欄は隠れる
    fireEvent.click(tsumo);
    expect(visibleHanSelects()).toHaveLength(0);

    // 選び直す → 入力はそのまま
    fireEvent.click(tsumo);
    expect(hanSelect().value).toBe("2");
  });

  it("別の列を押しても元の列の入力は残り、列ごとに別々に持つ", async () => {
    await visitCells();
    const [tsumo, ron] = firstRowCells();

    fireEvent.click(tsumo);
    fireEvent.change(hanSelect(), { target: { value: "2" } });

    // ロンへ → ロンの欄は空
    fireEvent.click(ron);
    expect(hanSelect().value).toBe("");
    fireEvent.change(hanSelect(), { target: { value: "3" } });

    // ツモへ戻る → ツモの入力が残っている
    fireEvent.click(tsumo);
    expect(hanSelect().value).toBe("2");
    fireEvent.click(ron);
    expect(hanSelect().value).toBe("3");
  });

  it("3 面待ち以上でツモ列をまとめて当てはめると、当てはめた後も 1 つの塊のまま", async () => {
    const question = await visitCellsWithWaits(3);

    // ツモ列を全部選ぶ（1 行目のツモ → 残りは「同じ回答にする」）
    fireEvent.click(firstRowCells()[0]);
    for (const joinable of screen.getAllByRole("button", {
      name: "joinable",
    })) {
      fireEvent.click(joinable);
    }
    expect(
      screen.getByRole("group", { name: "answeringTogether" }).closest("td")
        ?.rowSpan,
    ).toBe(question.waits.length);

    act(() => {
      useTenpaiScoreStore.getState().assignAnswer({
        kind: "score",
        answer: {
          han: 2,
          fu: 30,
          scoreFromKo: 300,
          scoreFromOya: 500,
          yakus: [],
        },
      });
    });

    // 当てはめた後も塊は割れず、回答の文字（支払い）が 1 つだけ出る
    const answered = screen
      .getAllByRole("button")
      .filter((button) => button.textContent?.includes("300/500"));
    expect(answered).toHaveLength(1);
    expect(answered[0].closest("td")?.rowSpan).toBe(question.waits.length);
  });

  it("当てはめると、その列の欄は空に戻る", async () => {
    await visitCells();
    const [tsumo] = firstRowCells();

    fireEvent.click(tsumo);
    fireEvent.change(hanSelect(), { target: { value: "2" } });
    act(() => {
      useTenpaiScoreStore.getState().assignAnswer({
        kind: "score",
        answer: {
          han: 2,
          fu: 30,
          scoreFromKo: 500,
          scoreFromOya: 1000,
          yakus: [],
        },
      });
    });

    // 続けて回答中になった 2 行目のツモの欄（同じ列）が空
    expect(rowCells(2)[0].getAttribute("aria-pressed")).toBe("true");
    expect(hanSelect().value).toBe("");
  });

  it("回答済みのマスを選び直すと、欄にその回答が入る（符だけ直すのに入れ直さない）", async () => {
    await visitCellsWithWaits(2, true);
    const [tsumo] = firstRowCells();

    fireEvent.click(tsumo);
    act(() => {
      useTenpaiScoreStore.getState().assignAnswer({
        kind: "score",
        answer: {
          han: 2,
          fu: 30,
          scoreFromKo: 500,
          scoreFromOya: 1000,
          yakus: [],
        },
      });
    });

    // 2 行目（未回答・回答中）を外して 1 行目（回答済み）だけを選ぶ
    fireEvent.click(rowCells(2)[0]);
    fireEvent.click(firstRowCells()[0]);
    expect(hanSelect().value).toBe("2");
    expect(visibleSelect("form.labels.fu").value).toBe("30");
  });

  it("まとめて答えた塊を押して 3 つめと一緒に選ぶと、欄にその回答が入り、当てはめるだけで 3 マスが 1 枚になる", async () => {
    const question = await visitCellsWithWaits(3, true);

    // 1・2 行目のツモをまとめて 2000/3900 で当てはめる → 3 行目のツモが回答中
    fireEvent.click(rowCells(1)[0]);
    fireEvent.click(rowCells(2)[0]);
    const shared = {
      han: 4,
      fu: 30,
      scoreFromKo: 2000,
      scoreFromOya: 3900,
      yakus: [],
    };
    act(() => {
      useTenpaiScoreStore.getState().assignAnswer({
        kind: "score",
        answer: shared,
      });
    });
    expect(hanSelect().value).toBe("");

    // 塊（1・2 行目）を押す → 3 行目と一緒に「まとめて回答中」になり、
    // 欄には塊の回答が入っている
    const run = screen
      .getAllByRole("button")
      .find((button) => button.textContent?.includes("2000/3900"));
    if (!run) throw new Error("回答済みの塊が無い");
    fireEvent.click(run);
    expect(
      screen.getByRole("group", { name: "answeringTogether" }).closest("td")
        ?.rowSpan,
    ).toBe(3);
    expect(hanSelect().value).toBe("4");
    expect(visibleSelect("form.labels.koTsumoScore").value).toBe("2000/3900");

    // 入れ直さずに当てはめる → 3 マスが 1 枚の塊になる
    fireEvent.click(screen.getByRole("button", { name: "cells.assign" }));
    const cells = useTenpaiScoreStore.getState().cellAnswers;
    for (const wait of question.waits.slice(0, 3)) {
      expect(
        cells[cellKeyOf({ agariHai: wait.agariHai, isTsumo: true })],
      ).toEqual({ kind: "score", answer: shared });
    }
    const answered = screen
      .getAllByRole("button")
      .filter((button) => button.textContent?.includes("2000/3900"));
    expect(answered).toHaveLength(1);
    expect(answered[0].closest("td")?.rowSpan).toBe(3);
  });

  it("入力の途中で回答済みのマスを押しても、入れかけの内容は置き換わらない", async () => {
    await visitCells();
    const [tsumo] = rowCells(1);

    // 1 行目のツモを当てはめる → 2 行目のツモが回答中
    fireEvent.click(tsumo);
    act(() => {
      useTenpaiScoreStore.getState().assignAnswer({
        kind: "score",
        answer: {
          han: 2,
          fu: 30,
          scoreFromKo: 500,
          scoreFromOya: 1000,
          yakus: [],
        },
      });
    });

    // 2 行目に別の翻を入れかけてから、1 行目（回答済み）を誤タップ
    fireEvent.change(hanSelect(), { target: { value: "3" } });
    fireEvent.click(rowCells(1)[0]);
    expect(hanSelect().value).toBe("3");
  });
});

// 盤面を離れて戻ってきた経路。判定は和了形の点数計算の盤面と同じ仕組みなので、
// ここでは「3 段階の途中の入力ごと引き継ぐ」ことだけを見る
describe("TenpaiScoreBoard の回答する項目の切り替え", () => {
  beforeEach(() => {
    cleanup();
    beginPracticeQuestion.mockClear();
    _resetPracticeQuota();
    useTenpaiScoreStore.getState().setQuestion(undefined);
  });

  // 旧い答え方で当てはめたマスを新しい答え方で判定すると不当に不正解になる。
  // 切り替えは出題ではないので、問題・成績・無料枠の消費には触れない
  it("マスの段階で切り替えると当てはめたマスが消え、問題と成績はそのまま", async () => {
    const question = await visitCells();
    act(() => {
      useTenpaiScoreStore.setState({ stats: { total: 4, correct: 3 } });
    });
    fireEvent.click(firstRowCells()[0]);
    act(() => {
      useTenpaiScoreStore.getState().assignAnswer({
        kind: "score",
        answer: {
          han: 2,
          fu: 30,
          scoreFromKo: 500,
          scoreFromOya: 1000,
          yakus: [],
        },
      });
    });
    expect(
      Object.keys(useTenpaiScoreStore.getState().cellAnswers),
    ).toHaveLength(1);

    fireEvent.click(screen.getByLabelText("answerSettings.label"));
    const toggles = within(screen.getByRole("dialog")).getAllByRole("checkbox");
    // 役の次の 2 つ目が「翻数と符も回答する」
    fireEvent.click(toggles[1]);

    expect(useTenpaiScoreSettingsStore.getState().requireHanFu).toBe(false);
    expect(screen.getByText("answerSettings.noteAnswering")).toBeDefined();
    const state = useTenpaiScoreStore.getState();
    expect(state.cellAnswers).toEqual({});
    expect(state.selectedCells).toEqual([]);
    expect(state.phase).toBe("cells");
    expect(state.currentQuestion).toBe(question);
    expect(state.stats).toEqual({ total: 4, correct: 3 });
    expect(beginPracticeQuestion).toHaveBeenCalledTimes(1);
  });
});

describe("TenpaiScoreBoard に同じ条件で戻ってきたとき", () => {
  beforeEach(() => {
    cleanup();
    beginPracticeQuestion.mockClear();
    _resetPracticeQuota();
    useTenpaiScoreStore.getState().setQuestion(undefined);
  });

  it("消費し直さず、点数の回答の途中から続けられる", async () => {
    const question = await visitCells();
    fireEvent.click(firstRowCells()[0]);
    act(() => {
      useTenpaiScoreStore.getState().assignAnswer({
        kind: "score",
        answer: {
          han: 2,
          fu: 30,
          scoreFromKo: 500,
          scoreFromOya: 1000,
          yakus: [],
        },
      });
    });

    cleanup();
    await act(async () => {
      render(<TenpaiScoreBoard />);
    });

    expect(beginPracticeQuestion).toHaveBeenCalledTimes(1);
    const state = useTenpaiScoreStore.getState();
    expect(state.currentQuestion).toBe(question);
    expect(state.phase).toBe("cells");
    expect(Object.keys(state.cellAnswers)).toHaveLength(1);
    expect(screen.getByRole("button", { name: "cells.submit" })).toBeDefined();
  });

  it("上限で止まっていたら聞き直す", async () => {
    beginPracticeQuestion.mockResolvedValueOnce({
      success: true,
      allowed: false,
      remaining: 0,
      limit: 3,
      signedIn: true,
      benefits: [],
    });
    await act(async () => {
      render(<TenpaiScoreBoard />);
    });
    expect(screen.getByText("perksTitle")).toBeDefined();

    cleanup();
    await act(async () => {
      render(<TenpaiScoreBoard />);
    });

    expect(beginPracticeQuestion).toHaveBeenCalledTimes(2);
    expect(useTenpaiScoreStore.getState().currentQuestion).toBeDefined();
  });
});

describe("関連問題URLからの出題", () => {
  it("指定された盤面を回数確認後に出し、戻ってきても再消費しない", async () => {
    cleanup();
    _resetPracticeQuota();
    beginPracticeQuestion.mockClear();
    useTenpaiScoreStore.getState().generateNewQuestion();
    const original = useTenpaiScoreStore.getState().currentQuestion!;
    const request = tenpaiArchiveRequestOf(original);
    const query = relatedPracticeHref(request).split("?")[1];
    useTenpaiScoreStore.getState().setQuestion(undefined);
    setSearchParams(query);
    await act(async () => {
      render(<TenpaiScoreBoard />);
    });
    const restored = useTenpaiScoreStore.getState().currentQuestion!;
    expect(tenpaiArchiveRequestOf(restored)).toEqual(request);
    expect(useTenpaiScoreStore.getState().isRelatedQuestion).toBe(true);
    expect(beginPracticeQuestion).toHaveBeenCalledTimes(1);
    cleanup();
    await act(async () => {
      render(<TenpaiScoreBoard />);
    });
    expect(useTenpaiScoreStore.getState().currentQuestion).toBe(restored);
    expect(beginPracticeQuestion).toHaveBeenCalledTimes(1);
    cleanup();
    setSearchParams("");
  });
});

// 問題ページの盤面。URL が指す 1 問だけを、無料枠を通さずに解かせる
describe("固定の問題（pinnedProblem）", () => {
  beforeEach(() => {
    cleanup();
    beginPracticeQuestion.mockClear();
    peekPracticeQuota.mockClear();
    routerPush.mockClear();
    _resetPracticeQuota();
    setSearchParams("");
    useTenpaiScoreStore.getState().setQuestion(undefined);
  });

  /** 固定する盤面を 1 つ作り、ストアは空に戻す */
  function makePinned() {
    useTenpaiScoreStore.getState().generateNewQuestion();
    const original = useTenpaiScoreStore.getState().currentQuestion;
    if (!original) throw new Error("問題を作れなかった");
    const request = tenpaiArchiveRequestOf(original);
    useTenpaiScoreStore.getState().setQuestion(undefined);
    return {
      request,
      pinnedProblem: {
        problem: JSON.stringify(request),
        key: "problem:test0001",
        publicId: "0123456789abcdef",
      },
    };
  }

  async function visitPinned(pinnedProblem: PinnedProblem) {
    await act(async () => {
      render(<TenpaiScoreBoard pinnedProblem={pinnedProblem} />);
    });
  }

  /** 今の盤面が固定した問題か */
  function expectPinnedQuestion(request: unknown) {
    const { currentQuestion } = useTenpaiScoreStore.getState();
    if (!currentQuestion) throw new Error("問題が無い");
    expect(tenpaiArchiveRequestOf(currentQuestion)).toEqual(request);
  }

  it("出題の許可も残数も聞かずに、その盤面の問題を出す", async () => {
    const { request, pinnedProblem } = makePinned();
    await visitPinned(pinnedProblem);

    expectPinnedQuestion(request);
    expect(screen.getByText("revealButton")).toBeDefined();
    expect(beginPracticeQuestion).not.toHaveBeenCalled();
    expect(peekPracticeQuota).not.toHaveBeenCalled();
    expect(screen.queryByText("remaining")).toBeNull();
  });

  it("無料枠を使い切った後でも、ペイウォールにせず問題を出す", async () => {
    const { request, pinnedProblem } = makePinned();
    beginPracticeQuestion.mockResolvedValueOnce({
      success: true,
      allowed: false,
      remaining: 0,
      limit: 1,
      signedIn: false,
      benefits: [],
    });
    await act(async () => {
      render(<TenpaiScoreBoard />);
    });
    expect(screen.getByText("perksTitle")).toBeDefined();

    cleanup();
    await visitPinned(pinnedProblem);

    expect(screen.queryByText("perksTitle")).toBeNull();
    expect(screen.getByText("revealButton")).toBeDefined();
    expectPinnedQuestion(request);
  });

  it("URL のクエリの条件と盤面は読まない", async () => {
    const { request, pinnedProblem } = makePinned();
    setSearchParams("ranges=non&measure=1&problem=broken");
    await visitPinned(pinnedProblem);

    expectPinnedQuestion(request);
    expect(useTenpaiScoreStore.getState().options.allowedRanges).toHaveLength(
      2,
    );
  });

  it("「次の問題へ」はその場で出題せず、同じ練習の play へ移る", async () => {
    const { request, pinnedProblem } = makePinned();
    await visitPinned(pinnedProblem);
    act(() => {
      useTenpaiScoreStore.getState().revealAnswer();
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "result.next" }));
    });

    expect(routerPush).toHaveBeenCalledTimes(1);
    expect(routerPush).toHaveBeenCalledWith("/practice/tenpai-score/play");
    expect(beginPracticeQuestion).not.toHaveBeenCalled();
    expectPinnedQuestion(request);
  });

  it("離れて戻っても作り直さず、解答中の状態を保つ", async () => {
    const { pinnedProblem } = makePinned();
    await visitPinned(pinnedProblem);
    const { currentQuestion, questionSeq } = useTenpaiScoreStore.getState();
    act(() => {
      useTenpaiScoreStore.getState().revealAnswer();
    });

    cleanup();
    await visitPinned(pinnedProblem);

    const state = useTenpaiScoreStore.getState();
    expect(state.currentQuestion).toBe(currentQuestion);
    expect(state.questionSeq).toBe(questionSeq);
    expect(state.phase === "result").toBe(true);
    expect(beginPracticeQuestion).not.toHaveBeenCalled();
  });

  it("組み立てられない盤面は出題できない案内を出し、ランダムな問題に差し替えない", async () => {
    await visitPinned({
      problem: "{}",
      key: "problem:test0002",
      publicId: "fedcba9876543210",
    });

    expect(screen.getByText("related.unavailable")).toBeDefined();
    expect(useTenpaiScoreStore.getState().currentQuestion).toBeUndefined();
    expect(beginPracticeQuestion).not.toHaveBeenCalled();
  });

  // 自動で次へ進むと、URL が指す問題の答え合わせを見ないまま離れてしまう
  it("正解で自動的に次へ進む設定でも、固定の問題では進まない", async () => {
    useTrainingSettingsStore.setState({ autoAdvanceOnCorrect: true });
    // 全マスを正しく当てはめる操作は省き、判定を正解に差し替える
    const original = {
      submitCells: useTenpaiScoreStore.getState().submitCells,
    };
    useTenpaiScoreStore.setState({
      submitCells: (mode) => {
        original.submitCells(mode);
        useTenpaiScoreStore.setState({ isAllCorrect: true });
      },
    });
    const answerCorrectly = async () => {
      act(() => {
        const store = useTenpaiScoreStore.getState();
        for (const wait of store.currentQuestion?.waits ?? [])
          store.toggleMachi(wait.agariHai);
        store.submitMachi();
        store.proceedToCells();
        // 1 マスずつ全部に当てはめ、「回答する」を押せる状態にする
        for (const wait of store.currentQuestion?.waits ?? []) {
          for (const isTsumo of [true, false]) {
            useTenpaiScoreStore.setState({ selectedCells: [] });
            store.toggleCell({ agariHai: wait.agariHai, isTsumo });
            store.assignAnswer({ kind: "noYaku" });
          }
        }
        useTenpaiScoreStore.setState({ selectedCells: [] });
      });
      await act(async () => {
        fireEvent.click(submitButton());
      });
    };
    try {
      // 対照: play では正解すると次の 1 問を聞く
      await act(async () => {
        render(<TenpaiScoreBoard />);
      });
      await answerCorrectly();
      expect(beginPracticeQuestion).toHaveBeenCalledTimes(2);

      cleanup();
      useTenpaiScoreStore.getState().setQuestion(undefined);
      beginPracticeQuestion.mockClear();
      const { request, pinnedProblem } = makePinned();
      await visitPinned(pinnedProblem);
      await answerCorrectly();

      expect(beginPracticeQuestion).not.toHaveBeenCalled();
      expect(routerPush).not.toHaveBeenCalled();
      expect(screen.getByRole("button", { name: "result.next" })).toBeDefined();
      expectPinnedQuestion(request);
    } finally {
      useTrainingSettingsStore.setState(
        useTrainingSettingsStore.getInitialState(),
      );
      useTenpaiScoreStore.setState(original);
    }
  });

  // 「次の問題へ」で play へ移り、返事が届く前にブラウザで戻る経路
  it("play の返事が戻った後に届いても、固定の問題を差し替えない", async () => {
    const { request, pinnedProblem } = makePinned();
    let release: (() => void) | undefined;
    beginPracticeQuestion.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () =>
            resolve({
              success: true,
              allowed: true,
              remaining: 2,
              limit: 3,
              signedIn: true,
              benefits: [],
            });
        }),
    );
    await act(async () => {
      render(<TenpaiScoreBoard />);
    });
    expect(beginPracticeQuestion).toHaveBeenCalledTimes(1);

    cleanup();
    await visitPinned(pinnedProblem);
    const { currentQuestion } = useTenpaiScoreStore.getState();
    await act(async () => release?.());

    expect(useTenpaiScoreStore.getState().currentQuestion).toBe(
      currentQuestion,
    );
    expectPinnedQuestion(request);
    expect(screen.queryByText("remaining")).toBeNull();
  });

  it("play へ移ると、play は自分の条件で許可を聞いて作り直す", async () => {
    const { pinnedProblem } = makePinned();
    await visitPinned(pinnedProblem);
    const pinned = useTenpaiScoreStore.getState().currentQuestion;

    cleanup();
    await act(async () => {
      render(<TenpaiScoreBoard />);
    });

    expect(beginPracticeQuestion).toHaveBeenCalledTimes(1);
    const state = useTenpaiScoreStore.getState();
    expect(state.currentQuestion).toBeDefined();
    expect(state.currentQuestion).not.toBe(pinned);
    expect(state.isRelatedQuestion).toBe(false);
  });
});
