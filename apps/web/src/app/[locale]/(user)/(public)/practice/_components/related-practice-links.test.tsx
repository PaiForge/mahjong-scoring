import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { messages } from "@mahjong-scoring/messages/ja";
import { messages as english } from "@mahjong-scoring/messages/en";
import {
  HaiKind,
  parseHais,
  parseTehai,
  rebuildAgariQuestion,
} from "@mahjong-scoring/core";
import { readRelatedProblem } from "@mahjong-scoring/features/practice/related-practice";
import { setPathname } from "@/test/navigation-mock";
import { AgariTehaiPatternNotes } from "./tehai-pattern-notes";

vi.mock("next/navigation", async () => await import("@/test/navigation-mock"));
vi.mock("@pai-forge/mahjong-react-ui", () => ({
  Hai: ({ hai }: { hai: number }) => <span>{hai}</span>,
}));

afterEach(() => {
  cleanup();
  setPathname("/");
});

function question() {
  return rebuildAgariQuestion(
    {
      hand: {
        closed: [...parseTehai("23444m567p678s234s")!.closed],
        exposed: [],
      },
      agariHai: parseHais("4m")[0],
      isTsumo: false,
      jikaze: HaiKind.Nan,
      bakaze: HaiKind.Ton,
      doraMarkers: [HaiKind.PinZu9],
      riichi: null,
    },
    {},
  )._unsafeUnwrap();
}

function practiceLinks(container: HTMLElement) {
  return [
    ...container.querySelectorAll<HTMLAnchorElement>('a[href*="/play?"]'),
  ];
}

describe("関連問題の導線", () => {
  it("注意点を開いたときだけ、別の和了牌と元の聴牌形を選べる", () => {
    const { container } = render(
      <NextIntlClientProvider locale="ja" messages={messages}>
        <AgariTehaiPatternNotes question={question()} />
      </NextIntlClientProvider>,
    );
    expect(practiceLinks(container)).toHaveLength(0);
    fireEvent.click(screen.getByRole("button"));
    const links = practiceLinks(container);
    expect(links.length).toBeGreaterThan(1);
    expect(
      screen.getByRole("link", { name: /この手の待ちをまとめて解く/ }),
    ).toBeDefined();
    for (const link of links) {
      const url = new URL(link.href);
      const kind = url.pathname.includes("tenpai-score")
        ? "tenpai-score"
        : "agari-score";
      const problem = readRelatedProblem(
        url.searchParams.get("problem")!,
        kind,
      );
      expect(problem?.kind).toBe(kind);
      // 答え方はリンクに載せない（開いた盤面は保存した答え方で始まる）
      expect([...url.searchParams.keys()].sort()).toEqual([
        "attempt",
        "problem",
      ]);
      expect(url.searchParams.get("attempt")).toBeTruthy();
      if (problem?.kind === "agari-score")
        expect(problem.payload.agariHai).not.toBe(question().agariHai);
    }
    const firstAttempt = links[0].href;
    fireEvent.click(screen.getByRole("button"));
    fireEvent.click(screen.getByRole("button"));
    expect(practiceLinks(container)[0].href).not.toBe(firstAttempt);
  });

  it("英語の解説から英語の練習へ進む", () => {
    setPathname("/en/practice/agari-score/play");
    const { container } = render(
      <NextIntlClientProvider locale="en" messages={english}>
        <AgariTehaiPatternNotes question={question()} />
      </NextIntlClientProvider>,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(screen.getByText("Solve next")).toBeDefined();
    expect(
      practiceLinks(container).every((link) =>
        new URL(link.href).pathname.startsWith("/en/practice/"),
      ),
    ).toBe(true);
  });
});
