import {
  calculateScore,
  getPaymentTotal,
  isMenzen,
  isYaochu,
  MentsuType,
  validateTehai14,
} from "@pai-forge/riichi-mahjong";
import { isOya } from "../core/kaze";
import { calculateMentsuFu } from "../core/score-table-math";
import { hasYakumanYaku } from "../core/yaku-names";
import { isFu } from "../score/constants";
import type {
  MentsuBreakdownCandidate,
  MentsuBreakdownRow,
} from "../score/mentsu-structure";
import { resolveMachiHenka } from "./machi-henka";
import type { AgariTehaiPatternQuestion, TehaiPattern } from "./types";

/** 三暗刻の翻数（鳴いても変わらない） */
const SANANKOU_HAN = 2;

/** ロンで完成した手の内の刻子（明刻として数える）か */
const isRonMinkou = (row: MentsuBreakdownRow) => row.isOpen && !row.isExposed;

/**
 * 待ち符の違う取り方をすると、採用した取り方と点数が変わるか
 * 待ち取り違え点差判定
 */
function machiReadingChangesScore(
  candidates: readonly MentsuBreakdownCandidate[],
): boolean {
  const selected = candidates.find((entry) => entry.isSelected);
  return (
    selected !== undefined &&
    candidates.some(
      (entry) => entry.machiFu !== selected.machiFu && !entry.isBest,
    )
  );
}

/**
 * ロンで完成した刻子を暗刻と数え間違えると、点数が変わるか
 * 明刻数え違え点差判定
 *
 * 暗刻と数えたときの符（中張 +2・么九 +4 を足して切り上げる）と役（暗刻が 3 つに
 * なれば三暗刻、4 つになれば四暗刻）で点数を引き直し、正しい点数と比べる。
 * 切り上げで同じ符に収まる手と、満貫以上で頭打ちになる手は変わらない。
 */
function ankouMisreadChangesScore(
  question: Readonly<AgariTehaiPatternQuestion>,
  candidate: MentsuBreakdownCandidate,
  minkou: MentsuBreakdownRow,
): boolean {
  const ankouCount =
    candidate.breakdown.fourMentsu.filter(
      (row) => row.mentsu.type !== MentsuType.Shuntsu && !row.isOpen,
    ).length + 1;
  if (ankouCount === 4) return true;
  // 役満の手は、符と通常役が変わっても支払いが変わらない
  if (hasYakumanYaku(candidate.yakuResult)) return false;
  const fuOf = (isOpen: boolean) =>
    calculateMentsuFu({
      isKantsu: false,
      isOpen,
      isYaochu: isYaochu(minkou.mentsu.hais[0]),
    });
  const fu = Math.ceil((candidate.rawFu + fuOf(false) - fuOf(true)) / 10) * 10;
  // 回答の選択肢に無い符（120 符以上）は出題されないので、比べない
  if (!isFu(fu)) return false;
  const misread = calculateScore(
    candidate.han + (ankouCount === 3 ? SANANKOU_HAN : 0),
    fu,
    {
      isOya: isOya(question.jikaze),
      isTsumo: question.isTsumo,
      ruleConfig: question.ruleConfig,
    },
  );
  return (
    getPaymentTotal(misread.payment) !== getPaymentTotal(candidate.payment)
  );
}

/**
 * 和了形の注意点。性質の判定は採用解釈だけ、読み替えは役のある全候補を使う。
 * 和了形パターン
 *
 * 待ちの取り方（machi-nijuu-kaishaku）とロンの明刻（ron-minkou）は、取り違えると
 * 点数が変わる手だけに当てる。どちらも形だけならありふれていて、丸めや満貫で
 * 同じ点数になる手にまで付けると、注意書きが読み飛ばされる。
 *
 * 役満では通常役が内訳から消えるので、平和の不成立理由として扱わない。
 * 七対子の候補は面子分解一覧に無いため、14 枚の純手牌が各牌種 2 枚であることと
 * 面子候補の存在で確かめる。この条件の面子手は二盃口形になる。
 *
 * 待ち変化（machi-henka）だけは和了形そのものではなく、和了牌を抜いた聴牌形の
 * 別の待ちと比べる。和了形の答え合わせで、別の待ちの問題（関連問題）へ誘導する
 * 根拠になる。聴牌形の答え合わせは待ちごとの違いを初めから並べるので判定しない。
 */
export const AGARI_TEHAI_PATTERNS: readonly TehaiPattern[] = [
  {
    key: "machi-nijuu-kaishaku",
    detectAgari: (_question, candidates) =>
      machiReadingChangesScore(candidates)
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
        block.kind === "Mentsu" && isRonMinkou(block.row) ? [index] : [],
      );
      const minkou = candidate.breakdown.fourMentsu.find(isRonMinkou);
      if (!minkou || !ankouMisreadChangesScore(question, candidate, minkou))
        return undefined;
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
  {
    key: "machi-henka",
    detectAgari: (question) => {
      const henka = resolveMachiHenka(question);
      return henka ? { kind: "machi-henka", henka } : undefined;
    },
  },
];
