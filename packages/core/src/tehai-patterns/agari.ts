import {
  isMenzen,
  MentsuType,
  validateTehai14,
} from "@pai-forge/riichi-mahjong";
import type { TehaiPattern } from "./types";

/**
 * 和了形の注意点。性質の判定は採用解釈だけ、読み替えは役のある全候補を使う。
 * 和了形パターン
 *
 * 役満では通常役が内訳から消えるので、平和の不成立理由として扱わない。
 * 七対子の候補は面子分解一覧に無いため、14 枚の純手牌が各牌種 2 枚であることと
 * 面子候補の存在で確かめる。この条件の面子手は二盃口形になる。
 */
export const AGARI_TEHAI_PATTERNS: readonly TehaiPattern[] = [
  {
    key: "machi-nijuu-kaishaku",
    detectAgari: (_question, candidates) =>
      new Set(candidates.map((candidate) => candidate.machiFu)).size > 1
        ? { kind: "interpretations", candidates }
        : undefined,
  },
  {
    key: "pinfu-kuzure",
    detectAgari: (question, candidates) => {
      const candidate = candidates.find((entry) => entry.isSelected);
      // 候補があれば 14 枚の検証は通っている（面子分解が同じ検証を通す）
      const tehai14 = validateTehai14(question.tehai);
      if (
        !candidate ||
        tehai14.isErr() ||
        !isMenzen(tehai14.value) ||
        question.answer.yakumanMultiplier > 0 ||
        candidate.yakuResult.some(([yaku]) => yaku === "Pinfu") ||
        !candidate.breakdown.fourMentsu.every(
          (row) => row.mentsu.type === MentsuType.Shuntsu,
        )
      )
        return undefined;
      const blockIndexes = candidate.breakdown.blocks.flatMap((block, index) =>
        block.kind === "Jantou" || block.row.agariHaiIndex !== undefined
          ? [index]
          : [],
      );
      return {
        kind: "agari",
        candidate,
        blockIndexes,
        fuDetails: (question.fuDetails ?? []).filter(
          ({ spec }) => spec?.kind === "jantou" || spec?.kind === "machi",
        ),
      };
    },
  },
  {
    key: "kui-pinfu",
    detectAgari: (question, candidates) => {
      const fuDetails = (question.fuDetails ?? []).filter(
        ({ spec }) => spec?.kind === "kuiPinfu",
      );
      const candidate = candidates.find((entry) => entry.isSelected);
      if (!candidate || fuDetails.length === 0) return undefined;
      return {
        kind: "agari",
        candidate,
        blockIndexes: candidate.breakdown.blocks.map((_block, index) => index),
        fuDetails,
      };
    },
  },
  {
    key: "ron-minkou",
    detectAgari: (question, candidates) => {
      const candidate = candidates.find((entry) => entry.isSelected);
      if (!candidate) return undefined;
      const blockIndexes = candidate.breakdown.blocks.flatMap((block, index) =>
        block.kind === "Mentsu" && block.row.isOpen && !block.row.isExposed
          ? [index]
          : [],
      );
      if (blockIndexes.length === 0) return undefined;
      return {
        kind: "agari",
        candidate,
        blockIndexes,
        fuDetails: question.fuDetails ?? [],
      };
    },
  },
  {
    key: "shuntsu-koutsu-yomikae",
    detectAgari: (_question, candidates) => {
      const counts = candidates.map(
        (candidate) =>
          candidate.breakdown.fourMentsu.filter(
            (row) => row.mentsu.type === MentsuType.Koutsu,
          ).length,
      );
      return new Set(counts).size > 1
        ? { kind: "interpretations", candidates }
        : undefined;
    },
  },
  {
    key: "chiitoitsu-ryanpeikou",
    detectAgari: (question, candidates) => {
      if (question.tehai.closed.length !== 14) return undefined;
      const pairs = [...new Set(question.tehai.closed)];
      if (
        pairs.some(
          (hai) =>
            question.tehai.closed.filter((value) => value === hai).length !== 2,
        )
      )
        return undefined;
      const candidate = candidates[0];
      return candidate ? { kind: "chiitoitsu", candidate, pairs } : undefined;
    },
  },
];
