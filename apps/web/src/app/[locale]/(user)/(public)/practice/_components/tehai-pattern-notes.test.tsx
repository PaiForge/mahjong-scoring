import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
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
import {
  AgariTehaiPatternNotes,
  TenpaiTehaiPatternNotes,
} from "./tehai-pattern-notes";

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
  for (let i = 0; i < 300; i++) {
    const question = generateValidTenpaiScoreQuestion({ rng });
    if (
      question?.waits.some((wait) => wait.ron === undefined) &&
      question.waits.some((wait) => wait.ron !== undefined)
    )
      return question;
  }
  throw new Error("片和了りの問題を生成できなかった");
}

describe("AgariTehaiPatternNotes", () => {
  it("パターンに当たる問題では、形の名前と説明を囲みに出す", () => {
    render(
      <AgariTehaiPatternNotes question={agari("222m456p678s555z99m", "2m")} />,
    );
    expect(screen.getByRole("heading", { name: "title" })).toBeDefined();
    expect(screen.getByText("patterns.ron-minkou.name")).toBeDefined();
    expect(screen.getByText("patterns.ron-minkou.summary")).toBeDefined();
    // 和了形のパターンは待ちの比較の行を持たない
    expect(screen.queryAllByTestId("hai")).toHaveLength(0);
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
  it("片和了りは、ロンできる待ちとできない待ちを牌で並べる", () => {
    const question = kataAgariQuestion();
    render(<TenpaiTehaiPatternNotes question={question} />);
    expect(screen.getByText("patterns.kata-agari.name")).toBeDefined();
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
