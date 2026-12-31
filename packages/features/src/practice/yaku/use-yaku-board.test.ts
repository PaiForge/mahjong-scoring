// @vitest-environment jsdom
import { createElement } from "react";
import { QuestionHostProvider, type QuestionHost } from "../use-question-host";
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isYakuQuestionInRange,
  type SanmaRuleId,
  type YakuRange,
} from "@mahjong-scoring/core";

import { useYakuBoard } from "./use-yaku-board";

afterEach(() => {
  vi.restoreAllMocks();
});

function render(range: YakuRange = "all", sanmaRule?: SanmaRuleId) {
  const onAnswer = vi.fn();
  const onRecordResult = vi.fn();
  const onYakuAnswered = vi.fn();
  const view = renderHook(() =>
    useYakuBoard({
      range,
      sanmaRule,
      showFeedback: false,
      onAnswer,
      onRecordResult,
      onYakuAnswered,
    }),
  );
  return { ...view, onAnswer, onRecordResult, onYakuAnswered };
}

describe("useYakuBoard", () => {
  it.each<YakuRange>(["one-han", "two-han-plus"])(
    "出題範囲 %s に収まる問題を出し、次の問題も範囲に収まる",
    (range) => {
      const { result, onAnswer } = render(range);
      const first = result.current.question!;
      expect(isYakuQuestionInRange(first.correctYakuNames, range)).toBe(true);

      act(() => result.current.handleToggleYaku("立直"));
      act(() => result.current.handleSubmit());
      act(() => onAnswer.mock.calls[0][1]());

      const next = result.current.question!;
      expect(next.id).not.toBe(first.id);
      expect(isYakuQuestionInRange(next.correctYakuNames, range)).toBe(true);
    },
  );

  it("三麻では三麻の問題を出し、苦手な役の記録（四麻の成績）には渡さない", () => {
    const sanma = render("two-han-plus", "tenhou");
    const question = sanma.result.current.question!;
    expect(question.context.sanma?.rule).toBe("tenhou");
    expect(
      isYakuQuestionInRange(question.correctYakuNames, "two-han-plus"),
    ).toBe(true);
    act(() => sanma.result.current.handleToggleYaku("立直"));
    act(() => sanma.result.current.handleSubmit());
    expect(sanma.onRecordResult).toHaveBeenCalledTimes(1);
    expect(sanma.onYakuAnswered).not.toHaveBeenCalled();

    const yonma = render();
    expect(yonma.result.current.question?.context).not.toHaveProperty("sanma");
    act(() => yonma.result.current.handleToggleYaku("立直"));
    act(() => yonma.result.current.handleSubmit());
    expect(yonma.onYakuAnswered).toHaveBeenCalledTimes(1);
  });

  it("役を 1 つも選んでいなければ送らない", () => {
    const { result, onAnswer } = render();
    act(() => result.current.handleSubmit());
    expect(onAnswer).not.toHaveBeenCalled();
  });

  it("成立していた役をすべて選んで送ると正解として記録する", () => {
    const { result, onAnswer, onRecordResult } = render();
    const question = result.current.question!;
    for (const name of question.correctYakuNames) {
      act(() => result.current.handleToggleYaku(name));
    }

    act(() => result.current.handleSubmit());

    expect(onRecordResult).toHaveBeenCalledTimes(1);
    expect(onAnswer).toHaveBeenCalledWith(true, expect.any(Function));
  });

  it("同じ役をもう一度押すと選択を外す", () => {
    const { result } = render();
    act(() => result.current.handleToggleYaku("立直"));
    act(() => result.current.handleToggleYaku("立直"));
    expect(result.current.selectedYaku.size).toBe(0);
  });

  it("次の問題へ進むと選択を解いて出題番号を進める", () => {
    const { result, onAnswer } = render();
    act(() => result.current.handleToggleYaku("立直"));
    act(() => result.current.handleSubmit());
    act(() => onAnswer.mock.calls[0][1]());
    expect(result.current.selectedYaku.size).toBe(0);
    expect(result.current.questionIndex).toBe(1);
  });
});

it("サーバーが受理した解答だけを採点後の正解で記録する", () => {
  const question = {
    ...render().result.current.question!,
    correctYakuNames: [],
  };
  const grade = vi
    .fn<QuestionHost["grade"]>()
    .mockReturnValueOnce(false)
    .mockReturnValue(true);
  const onYakuAnswered = vi.fn();
  const { result } = renderHook(
    () =>
      useYakuBoard({
        range: "all",
        sanmaRule: undefined,
        showFeedback: false,
        onAnswer: vi.fn(),
        onYakuAnswered,
      }),
    {
      wrapper: ({ children }) =>
        createElement(QuestionHostProvider, {
          children,
          value: {
            question,
            grade,
            advance: vi.fn(),
            registerUnanswered: vi.fn(),
          },
        }),
    },
  );
  act(() => result.current.handleToggleYaku("平和"));
  act(() => {
    result.current.handleSubmit();
    result.current.handleSubmit();
    result.current.handleSubmit();
  });
  expect(grade).toHaveBeenCalledTimes(2);
  expect(onYakuAnswered).not.toHaveBeenCalled();
  act(() =>
    grade.mock.calls[1]![1]({
      ...question,
      correctYakuNames: ["平和", "断么九"],
    }),
  );
  expect(onYakuAnswered).toHaveBeenCalledWith({
    correct: ["Pinfu"],
    missed: ["Tanyao"],
    wrong: [],
  });
});

it("役の解答の通知が投げても記録と採点は続き、例外は外へ出ない", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const onAnswer = vi.fn();
  const onRecordResult = vi.fn();
  const { result } = renderHook(() =>
    useYakuBoard({
      range: "all",
      sanmaRule: undefined,
      showFeedback: false,
      onAnswer,
      onRecordResult,
      onYakuAnswered: () => {
        throw new Error("boom");
      },
    }),
  );
  act(() => result.current.handleToggleYaku("立直"));

  expect(() => act(() => result.current.handleSubmit())).not.toThrow();

  expect(onRecordResult).toHaveBeenCalledTimes(1);
  expect(onAnswer).toHaveBeenCalledTimes(1);
  expect(warn).toHaveBeenCalledWith("onYakuAnswered failed", expect.any(Error));
});
