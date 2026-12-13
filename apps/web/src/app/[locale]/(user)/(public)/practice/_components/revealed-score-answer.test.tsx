import { render, screen, cleanup } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

// 共通の intl-mock は `t.rich` のタグを描かずキーだけを返すため、タグの中に
// 置く正解が消える。ここではタグ関数を呼ぶスタブを使う
vi.mock("next-intl", () => ({
  useTranslations: () => {
    const t = (key: string) => key;
    t.rich = (
      key: string,
      tags: Record<string, (chunks: ReactNode[]) => ReactNode>,
    ) => tags.answer?.([]) ?? key;
    return t;
  },
}));

const { RevealedScoreAnswer } = await import("./revealed-score-answer");

describe("RevealedScoreAnswer", () => {
  beforeEach(() => {
    cleanup();
  });

  it("正解の点数は押せない文字で出す（点数表は答え合わせの面から開く）", () => {
    render(
      <RevealedScoreAnswer
        answer={{ type: "oyaTsumo", all: 3900 }}
        translationNamespace="x"
      />,
    );

    expect(screen.getByText("3900all")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
