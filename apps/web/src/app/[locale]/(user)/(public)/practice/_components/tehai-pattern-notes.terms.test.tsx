/**
 * 手牌パターンの注意書きの用語リンクのテスト
 *
 * @description
 * 本物の辞書で描き、説明文の `[[slug|表示語]]` が用語ページへのリンクになることを
 * 確かめる。`tehai-pattern-notes.test.tsx` は辞書のスタブがキーを返すので、説明文の
 * マークアップを通らない（辞書からマークアップを外しても、注意書きが用語入りの本文と
 * して描かなくなっても気づけない）。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import {
  HaiKind,
  buildScoreQuestion,
  parseHais,
  parseTehai,
  validateTehai14,
} from "@mahjong-scoring/core";
import { messages } from "@mahjong-scoring/messages/ja";

import { useDisplaySettingsStore } from "@/app/_hooks/use-display-settings-store";

import { AgariTehaiPatternNotes } from "./tehai-pattern-notes";

vi.mock("@pai-forge/mahjong-react-ui", () => ({
  Hai: ({ hai }: { hai: number }) => <span data-testid="hai">{hai}</span>,
}));

/** ロンで明刻になる形（2m のロンで 222m がそろう） */
function ronMinkouQuestion() {
  const tehai = parseTehai("222m456p678s555z99m");
  if (!tehai) throw new Error("手牌を読めなかった");
  return buildScoreQuestion({
    jikaze: HaiKind.Nan,
    bakaze: HaiKind.Ton,
    doraMarkers: [],
    ruleConfig: {},
    tehai: validateTehai14(tehai)._unsafeUnwrap(),
    agariHai: parseHais("2m")[0],
    isTsumo: false,
  })._unsafeUnwrap();
}

function renderNotes() {
  return render(
    <NextIntlClientProvider locale="ja" messages={messages}>
      <AgariTehaiPatternNotes question={ronMinkouQuestion()} />
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  useDisplaySettingsStore.setState({ termLinks: true });
});

afterEach(() => {
  cleanup();
});

describe("注意書きの用語リンク", () => {
  it("説明文の語を用語ページへのリンクにし、マークアップを残さない", () => {
    const { container } = renderNotes();
    const entry = screen.getByRole("button");
    // 閉じている間は面が無いので、指す先も持たない
    expect(entry.getAttribute("aria-controls")).toBeNull();

    fireEvent.click(entry);
    expect(entry.getAttribute("aria-controls")).not.toBeNull();
    const links = [...container.querySelectorAll("a")].map((link) => [
      link.textContent,
      link.getAttribute("href"),
    ]);
    expect(links).toEqual([
      ["刻子", "/reference/glossary/koutsu"],
      ["明刻", "/reference/glossary/minkou"],
      ["暗刻", "/reference/glossary/ankou"],
    ]);
    expect(container.textContent).not.toContain("[[");
  });

  it("用語リンクを切っている読者には、語を地の文として出す", () => {
    useDisplaySettingsStore.setState({ termLinks: false });
    const { container } = renderNotes();
    fireEvent.click(screen.getByRole("button"));
    expect(container.querySelectorAll("a")).toHaveLength(0);
    expect(container.textContent).toContain("明刻として数えます");
    expect(container.textContent).not.toContain("[[");
  });
});
