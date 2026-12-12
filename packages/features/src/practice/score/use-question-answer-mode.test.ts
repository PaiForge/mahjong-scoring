// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { ScorePracticeModeFlags } from "./generator-options";
import { useQuestionAnswerMode } from "./use-question-answer-mode";

const scoreOnly: ScorePracticeModeFlags = {
  requireYaku: false,
  requireHanFu: false,
  exactHan: false,
  requireFuForMangan: false,
};
const withHanFu: ScorePracticeModeFlags = {
  ...scoreOnly,
  requireHanFu: true,
};

function render(saved: ScorePracticeModeFlags, isLocked: boolean) {
  return renderHook(
    (props: { saved: ScorePracticeModeFlags; isLocked: boolean }) =>
      useQuestionAnswerMode(props.saved, props.isLocked),
    { initialProps: { saved, isLocked } },
  );
}

describe("useQuestionAnswerMode", () => {
  it("答え合わせの前に切り替えると、その問題から新しい答え方になる", () => {
    const view = render(scoreOnly, false);
    expect(view.result.current).toBe(scoreOnly);

    view.rerender({ saved: withHanFu, isLocked: false });

    expect(view.result.current).toBe(withHanFu);
  });

  it("答え合わせ中に切り替えても判定したときの答え方のままで、次の問題から切り替わる", () => {
    const view = render(scoreOnly, false);
    view.rerender({ saved: scoreOnly, isLocked: true });

    view.rerender({ saved: withHanFu, isLocked: true });
    expect(view.result.current).toBe(scoreOnly);

    view.rerender({ saved: withHanFu, isLocked: false });
    expect(view.result.current).toBe(withHanFu);
  });

  it("中身が同じ設定が別の参照で来ても、返す参照を変えない", () => {
    const view = render(withHanFu, false);

    view.rerender({ saved: { ...withHanFu }, isLocked: false });

    expect(view.result.current).toBe(withHanFu);
  });
});
