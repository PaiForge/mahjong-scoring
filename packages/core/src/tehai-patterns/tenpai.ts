import { scoreYakuIdOfName, type ScoreYakuId } from "../core/yaku-names";
import type { TenpaiScoreQuestion } from "../problem/tenpai-score/types";
import type {
  TehaiPattern,
  TehaiPatternEvidence,
  TehaiPatternWaitComparison,
} from "./types";

/** 同じ和了方法で待ちの役を比較する。異なる役の比較を OR で潰さない */
function compareWaitYaku(
  question: Readonly<TenpaiScoreQuestion>,
  yakuGroups: readonly (readonly ScoreYakuId[])[],
): TehaiPatternEvidence | undefined {
  const comparisons: TehaiPatternWaitComparison[] = [];
  for (const yaku of yakuGroups) {
    for (const isTsumo of [true, false]) {
      const presence = question.waits.map((wait) => {
        const scored = isTsumo ? wait.tsumo : wait.ron;
        const present =
          scored?.yakuDetails.some((detail) => {
            const id = scoreYakuIdOfName(detail.name);
            return id !== undefined && yaku.includes(id);
          }) ?? false;
        return { agariHai: wait.agariHai, present };
      });
      const present = presence
        .filter((wait) => wait.present)
        .map((wait) => wait.agariHai);
      const absent = presence
        .filter((wait) => !wait.present)
        .map((wait) => wait.agariHai);
      if (present.length > 0 && absent.length > 0)
        comparisons.push({ yaku, isTsumo, present, absent });
    }
  }
  return comparisons.length > 0 ? { kind: "waits", comparisons } : undefined;
}

/**
 * 待ち間の比較を要する聴牌形パターン
 *
 * 採用結果の役を比較する。一盃口は二盃口も含む役群とし、上位役だけが付く待ちを
 * 「一盃口が崩れた」とは呼ばない。三色と一通は別々に比較して根拠を残す。
 * 片和了りはロンの可否だけ。ツモ役なしの待ちは既存の出題型では扱えない。
 */
export const TENPAI_TEHAI_PATTERNS: readonly TehaiPattern[] = [
  {
    key: "kata-iipeikou",
    detectTenpai: (question) =>
      compareWaitYaku(question, [["Iipeikou", "Ryanpeikou"]]),
  },
  {
    key: "kata-tanyao",
    detectTenpai: (question) => compareWaitYaku(question, [["Tanyao"]]),
  },
  {
    key: "takame-sanshoku-ittsu",
    detectTenpai: (question) =>
      compareWaitYaku(question, [["SanshokuDoujun"], ["Ikkitsuukan"]]),
  },
  {
    key: "kata-agari",
    detectTenpai: (question) => {
      const canRon = question.waits
        .filter((wait) => wait.ron !== undefined)
        .map((wait) => wait.agariHai);
      const cannotRon = question.waits
        .filter((wait) => wait.ron === undefined)
        .map((wait) => wait.agariHai);
      return canRon.length > 0 && cannotRon.length > 0
        ? { kind: "ron-availability", canRon, cannotRon }
        : undefined;
    },
  },
];
