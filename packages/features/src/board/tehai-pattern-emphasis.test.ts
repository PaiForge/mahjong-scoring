import {
  HaiKind,
  buildScoreQuestion,
  detectAgariTehaiPatterns,
  parseHais,
  parseTehai,
  resolveMentsuBreakdowns,
  validateTehai14,
} from "@mahjong-scoring/core";
import { describe, expect, it } from "vitest";

import { tehaiPatternEmphasisOf } from "./tehai-pattern-emphasis";

/** ロンの和了形と、その解釈の候補・手牌パターン */
function agari(mpsz: string, hai: string) {
  const tehai = parseTehai(mpsz);
  if (!tehai) throw new Error(mpsz);
  const question = buildScoreQuestion({
    jikaze: HaiKind.Nan,
    bakaze: HaiKind.Ton,
    doraMarkers: [],
    ruleConfig: {},
    tehai: validateTehai14(tehai)._unsafeUnwrap(),
    agariHai: parseHais(hai)[0],
    isTsumo: false,
  })._unsafeUnwrap();
  return {
    hits: detectAgariTehaiPatterns(question),
    candidates: resolveMentsuBreakdowns(question.tehai, question),
  };
}

describe("tehaiPatternEmphasisOf", () => {
  it("分解を持たない手では何も強調しない", () => {
    const { hits } = agari("222m456p678s555z99m", "2m");
    expect(tehaiPatternEmphasisOf(hits, undefined)).toEqual({
      lines: [],
      rowIndexes: [],
    });
  });

  it("ロンで明刻になる形は、採用解釈の明刻の行に色を付ける", () => {
    const { hits, candidates } = agari("222m456p678s555z99m", "2m");
    const [selected] = candidates;
    const emphasis = tehaiPatternEmphasisOf(hits, selected);
    expect(emphasis.lines).toContainEqual({
      key: "ron-minkou",
      detail: { kind: "rows" },
    });
    expect(emphasis.rowIndexes.length).toBeGreaterThan(0);
    for (const index of emphasis.rowIndexes) {
      const block = selected.breakdown.blocks[index];
      expect(block.kind === "Mentsu" && block.row.isOpen).toBe(true);
    }
  });

  it("待ちの取り方で符が変わる形は、解釈ごとの待ちと待ち符を添える", () => {
    const { hits, candidates } = agari("23444m567p678s234s", "4m");
    expect(candidates.length).toBeGreaterThan(1);
    const details = candidates.map(
      (candidate) =>
        tehaiPatternEmphasisOf(hits, candidate).lines.find(
          ({ key }) => key === "machi-nijuu-kaishaku",
        )?.detail,
    );
    expect(details.every((detail) => detail?.kind === "wait")).toBe(true);
    const fus = details.map((detail) =>
      detail?.kind === "wait" ? detail.fu : undefined,
    );
    expect(fus).toEqual(candidates.map(({ machiFu }) => machiFu));
    expect(new Set(fus).size).toBeGreaterThan(1);
  });

  it("行の強調は根拠の解釈を表示しているときだけ出す", () => {
    const { hits, candidates } = agari("23444m567p678s234s", "4m");
    const agariHits = hits.filter(({ evidence }) => evidence.kind === "agari");
    const others = candidates.filter(({ isSelected }) => !isSelected);
    for (const other of others) {
      expect(tehaiPatternEmphasisOf(agariHits, other)).toEqual({
        lines: [],
        rowIndexes: [],
      });
    }
  });

  it("全部の行が根拠になるパターンは行を強調しない", () => {
    const { candidates } = agari("222m456p678s555z99m", "2m");
    const [selected] = candidates;
    const emphasis = tehaiPatternEmphasisOf(
      [
        {
          key: "kui-pinfu",
          evidence: {
            kind: "agari",
            candidate: selected,
            blockIndexes: selected.breakdown.blocks.map((_, index) => index),
            fuDetails: [],
          },
        },
      ],
      selected,
    );
    expect(emphasis).toEqual({ lines: [], rowIndexes: [] });
  });
});
