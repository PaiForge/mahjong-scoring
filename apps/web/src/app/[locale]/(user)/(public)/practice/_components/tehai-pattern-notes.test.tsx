import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  HaiKind,
  buildScoreQuestion,
  generateValidTenpaiScoreQuestion,
  mulberry32,
  parseHais,
  parseTehai,
  validateTehai14,
} from "@mahjong-scoring/core";
import type { TenpaiScoreQuestion } from "@mahjong-scoring/core";
import { toScoreQuestionResult } from "@mahjong-scoring/features/results/score-question-result";
import { TehaiPatternGuideModalProvider } from "./tehai-pattern-guide-modal-provider";
import {
  AgariTehaiPatternNotes,
  ScoreResultTehaiPatternNotes,
  TenpaiTehaiPatternNotes,
} from "./tehai-pattern-notes";
import { generateOrThrow } from "@mahjong-scoring/features/test/generate-or-throw";

vi.mock("next-intl", async () => await import("@/test/intl-mock"));
// 注意書きの文言は features の共有フックが use-intl から引く
vi.mock("use-intl", async () => await import("@/test/intl-mock"));
vi.mock("@pai-forge/mahjong-react-ui", () => ({
  Hai: ({ hai }: { hai: number }) => <span data-testid="hai">{hai}</span>,
}));

/** ロンの和了形を組む */
function agari(mpsz: string, hai: string) {
  const tehai = parseTehai(mpsz);
  if (!tehai) throw new Error(mpsz);
  return buildScoreQuestion({
    jikaze: HaiKind.Nan,
    bakaze: HaiKind.Ton,
    doraMarkers: [],
    ruleConfig: {},
    tehai: validateTehai14(tehai)._unsafeUnwrap(),
    agariHai: parseHais(hai)[0],
    isTsumo: false,
  })._unsafeUnwrap();
}

/** ロンできる待ちとできない待ちの両方を持つ聴牌形（片和了り） */
function kataAgariQuestion(): TenpaiScoreQuestion {
  const rng = mulberry32(1);
  return generateOrThrow(() => {
    const question = generateValidTenpaiScoreQuestion({ rng });
    return question?.waits.some((wait) => wait.ron === undefined) &&
      question.waits.some((wait) => wait.ron !== undefined)
      ? question
      : undefined;
  }, 300);
}

/** 入口の行（見出しと形の名前を持つボタン） */
function entry() {
  return screen.getByRole("button", { name: /^title/ });
}

describe("AgariTehaiPatternNotes", () => {
  it("解説ページを持つ形では、開いた面に解説へのリンクを置く（モーダルの無い画面ではページへの素のリンク）", () => {
    render(
      <AgariTehaiPatternNotes question={agari("234456m567p22678s", "7s")} />,
    );
    expect(entry().textContent).toContain("patterns.pinfu-kuzure.name");
    // 閉じている間は置かない（入口の行から直接ページへ送らない）
    expect(screen.queryByRole("link", { name: "readGuide" })).toBeNull();
    fireEvent.click(entry());
    expect(
      screen.getByRole("link", { name: "readGuide" }).getAttribute("href"),
    ).toBe("/lessons/patterns/pinfu-kuzure");
  });

  it("解説のモーダルを持つ画面では、リンクはページへ送らずに要点のモーダルを開く", () => {
    render(
      <TehaiPatternGuideModalProvider
        guides={{
          "pinfu-kuzure": {
            title: "guide-title",
            digest: <p>guide-digest</p>,
            href: "/lessons/patterns/pinfu-kuzure",
          },
        }}
        viewPageLabel="view-page"
        closeLabel="close"
      >
        <AgariTehaiPatternNotes question={agari("234456m567p22678s", "7s")} />
      </TehaiPatternGuideModalProvider>,
    );
    fireEvent.click(entry());
    expect(screen.queryByText("guide-digest")).toBeNull();
    fireEvent.click(screen.getByRole("link", { name: "readGuide" }));
    expect(screen.getByRole("dialog", { name: "guide-title" })).toBeTruthy();
    expect(screen.getByText("guide-digest")).toBeTruthy();
    // ページへはモーダルの中から進む
    expect(
      screen.getByRole("link", { name: "view-page" }).getAttribute("href"),
    ).toBe("/lessons/patterns/pinfu-kuzure");
  });

  it("解説ページを持たない形では、解説ページへのリンクを置かない", () => {
    render(
      <AgariTehaiPatternNotes question={agari("222m456p678s555z88m", "2m")} />,
    );
    fireEvent.click(entry());
    expect(screen.queryByRole("link", { name: "readGuide" })).toBeNull();
  });

  it("パターンに当たる問題では、閉じた入口の行に形の名前だけを出す", () => {
    render(
      <AgariTehaiPatternNotes question={agari("222m456p678s555z88m", "2m")} />,
    );
    expect(entry().getAttribute("aria-expanded")).toBe("false");
    expect(entry().textContent).toContain("patterns.ron-minkou.name");
    expect(screen.queryByText("patterns.ron-minkou.summary")).toBeNull();
  });

  it("入口を押すと説明が開き、もう一度押すと閉じる", () => {
    render(
      <AgariTehaiPatternNotes question={agari("222m456p678s555z88m", "2m")} />,
    );
    fireEvent.click(entry());
    expect(entry().getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("patterns.ron-minkou.summary")).toBeDefined();
    // 形が 1 つなら名前は入口の行だけに出し、面の中では繰り返さない
    expect(screen.getAllByText("patterns.ron-minkou.name")).toHaveLength(1);
    // 和了形のパターンは待ちの比較の行を持たない
    expect(screen.queryAllByTestId("hai")).toHaveLength(0);

    fireEvent.click(entry());
    expect(screen.queryByText("patterns.ron-minkou.summary")).toBeNull();
  });

  it("別の待ちで役が変わる手は、ほかの注意点が無くても入口を出す", () => {
    // 23m の両面。4m なら断么九・平和、1m なら平和だけ
    render(
      <AgariTehaiPatternNotes question={agari("234m456p678s234s88p", "4m")} />,
    );
    expect(entry().textContent).toContain("patterns.machi-henka.name");
    fireEvent.click(entry());
    expect(screen.getByText("patterns.machi-henka.summary")).toBeDefined();
  });

  it("問題が変わると閉じた状態に戻る", () => {
    const { rerender } = render(
      <AgariTehaiPatternNotes question={agari("222m456p678s555z88m", "2m")} />,
    );
    fireEvent.click(entry());
    rerender(
      <AgariTehaiPatternNotes question={agari("222m456p678s555z88m", "2m")} />,
    );
    expect(entry().getAttribute("aria-expanded")).toBe("false");
  });

  it("どのパターンにも当たらない問題では何も描かない", () => {
    // 平和のロン（両面待ち・役牌でない雀頭）
    const { container } = render(
      <AgariTehaiPatternNotes question={agari("234m567m345p67s99p8s", "8s")} />,
    );
    expect(container.innerHTML).toBe("");
  });
});

describe("TenpaiTehaiPatternNotes", () => {
  it("片和了りは、開くとロンできる待ちとできない待ちを牌で並べる", () => {
    const question = kataAgariQuestion();
    render(<TenpaiTehaiPatternNotes question={question} />);
    expect(entry().textContent).toContain("patterns.kata-agari.name");
    expect(screen.queryAllByTestId("hai")).toHaveLength(0);
    fireEvent.click(entry());
    const present = screen.getByText("patterns.kata-agari.present");
    const absent = screen.getByText("patterns.kata-agari.absent");
    const haisOf = (label: HTMLElement) =>
      [
        ...(label.parentElement?.querySelectorAll("[data-testid=hai]") ?? []),
      ].map((node) => Number(node.textContent));
    expect(haisOf(present)).toEqual(
      question.waits.filter((w) => w.ron !== undefined).map((w) => w.agariHai),
    );
    expect(haisOf(absent)).toEqual(
      question.waits.filter((w) => w.ron === undefined).map((w) => w.agariHai),
    );
  });
});

describe("ScoreResultTehaiPatternNotes", () => {
  it("保存された結果からも同じ注意書きを出し、再描画しても開いたままにする", () => {
    const result = toScoreQuestionResult(
      agari("222m456p678s555z88m", "2m"),
      undefined,
    );
    const { rerender } = render(
      <ScoreResultTehaiPatternNotes result={result} />,
    );
    expect(entry().textContent).toContain("patterns.ron-minkou.name");
    fireEvent.click(entry());
    rerender(<ScoreResultTehaiPatternNotes result={result} />);
    expect(entry().getAttribute("aria-expanded")).toBe("true");
  });

  it("出題を持たない結果では何も描かない", () => {
    const { question: _question, ...withoutQuestion } = toScoreQuestionResult(
      agari("222m456p678s555z88m", "2m"),
      undefined,
    );
    const { container } = render(
      <ScoreResultTehaiPatternNotes result={withoutQuestion} />,
    );
    expect(container.innerHTML).toBe("");
  });
});
