import {
  isAnswerYakuId,
  SCORE_YAKU_NAME_MAP,
  YAKUHAI_ENTRY_NAME,
  type ScoreYakuId,
} from "@mahjong-scoring/core";
import { resolveYakuCheatsheetName } from "../yaku/examples";
import type { YakuAnswerRecord } from "./record";

/**
 * 役 1 つの集計
 * 役別集計
 */
export interface YakuTally {
  readonly id: ScoreYakuId;
  /** 成立していた回数（選べた + 見落とした） */
  readonly expected: number;
  /** 成立していたのに選ばなかった回数 */
  readonly missed: number;
  /** 成立していないのに選んだ回数 */
  readonly wrong: number;
}

/**
 * 残っている記録の集計（サーバーが返し、分析はこれを読む）
 * 役の解答集計
 */
export interface YakuAnswerSummary {
  /** 集計した解答の数（役を選んで答えた解答。最大 `YAKU_ANSWER_RECORD_LIMIT`） */
  readonly answers: number;
  /** 1 回以上現れた役だけ */
  readonly yaku: readonly YakuTally[];
  /** 役牌が複数ある手も 1 問として数える。旧サーバーには無い。 */
  readonly yakuhai?: Omit<YakuTally, "id">;
}

/** 記録の列を役ごとに数える */
export function tallyYakuAnswers(
  records: readonly YakuAnswerRecord[],
): YakuAnswerSummary {
  const tallies = new Map<ScoreYakuId, YakuTally>();
  const bump = (
    id: ScoreYakuId,
    field: "expected" | "missed" | "wrong",
  ): void => {
    const current = tallies.get(id) ?? { id, expected: 0, missed: 0, wrong: 0 };
    tallies.set(id, { ...current, [field]: current[field] + 1 });
  };
  const yakuhai = { expected: 0, missed: 0, wrong: 0 };
  const isYakuhai = (id: ScoreYakuId) =>
    SCORE_YAKU_NAME_MAP[id].startsWith(YAKUHAI_ENTRY_NAME);
  for (const record of records) {
    const missed = record.missed.some(isYakuhai);
    if (missed || record.correct.some(isYakuhai)) yakuhai.expected++;
    if (missed) yakuhai.missed++;
    if (record.wrong.some(isYakuhai)) yakuhai.wrong++;
    for (const id of record.correct) bump(id, "expected");
    for (const id of record.missed) {
      bump(id, "expected");
      bump(id, "missed");
    }
    for (const id of record.wrong) bump(id, "wrong");
  }
  return {
    answers: records.length,
    yaku: [...tallies.values()],
    ...(yakuhai.expected || yakuhai.wrong ? { yakuhai } : {}),
  };
}

/**
 * 分析を出すのに要る解答の数
 * 分析の最小解答数
 *
 * これより少ないうちは、どの役も「苦手」と言わず、あと何回で出るかを伝える。
 */
export const MIN_ANSWERS_FOR_ANALYSIS = 10;
/** 見落としを判定するのに要る、その役が成立していた回数 */
export const MIN_EXPECTED_FOR_MISSED = 5;
/** 見落としが多いとみなす割合（成立していた回数に対する見落としの割合） */
export const MISSED_RATE_THRESHOLD = 0.3;
/** 誤選択が多いとみなす回数 */
export const MIN_WRONG = 3;
/** 一度に挙げる苦手な役の数 */
const MAX_WEAK_YAKU = 5;

/**
 * 苦手と判定した役（早見表の 1 項目。役別の練習の題材と同じ単位）
 * 苦手な役
 */
export interface WeakYaku {
  /** 早見表の項目名（役別の練習の題材の `name`。役牌は 1 項目にまとめる） */
  readonly name: string;
  /** 見落としが多い（成立 5 回以上で、3 割以上を見落とした） */
  readonly missesOften: boolean;
  /** 誤って選ぶことが多い（3 回以上） */
  readonly picksWrongly: boolean;
  /** 判定の根拠。画面にそのまま出す */
  readonly expected: number;
  readonly missed: number;
  readonly wrong: number;
}

/**
 * 苦手な役の分析結果
 * 苦手分析
 */
export interface YakuWeaknessAnalysis {
  /** 集計した解答の数 */
  readonly answers: number;
  /** 分析を出せるだけの解答があるか（`MIN_ANSWERS_FOR_ANALYSIS`） */
  readonly enough: boolean;
  /** 苦手な役（重い順。解答が足りないうちは空） */
  readonly weak: readonly WeakYaku[];
}

/**
 * 集計から苦手な役を判定する
 * 苦手な役の分析
 *
 * 見落とし（成立していたのに選ばなかった）と誤選択（成立していないのに選んだ）を別々に
 * 判定し、根拠の回数ごと返す。単位は早見表の項目 — 役別の練習をその項目から始められる。
 * 早見表に無い役（立直・門前清自摸和などの状況役）は、練習の題材にできないので挙げない。
 *
 * @design 母数が少ないうちは判定しない
 * - 解答が `MIN_ANSWERS_FOR_ANALYSIS` 回に満たなければ、どの役も挙げない
 * - 見落としは、その役が `MIN_EXPECTED_FOR_MISSED` 回以上成立していて、割合が
 *   `MISSED_RATE_THRESHOLD` 以上のとき。1 回成立して 1 回見落とした役を「100% 見落とす」と
 *   言わない
 * - 誤選択は割合ではなく回数（`MIN_WRONG` 回以上）。分母（成立していなかった解答の数）は
 *   どの役でもほぼ解答の総数で、割合にすると差が出ない
 *
 * 並びは見落としの割合の高い順、同じなら誤選択の多い順。上位 5 つまで。
 */
export function analyzeYakuWeakness(
  summary: YakuAnswerSummary,
): YakuWeaknessAnalysis {
  const { answers } = summary;
  const enough = answers >= MIN_ANSWERS_FOR_ANALYSIS;
  if (!enough) return { answers, enough, weak: [] };
  const groups = new Map<
    string,
    { expected: number; missed: number; wrong: number }
  >();
  for (const tally of summary.yaku) {
    if (!isAnswerYakuId(tally.id)) continue;
    const name = resolveYakuCheatsheetName(SCORE_YAKU_NAME_MAP[tally.id]);
    if (name === undefined) continue;
    const group = groups.get(name) ?? { expected: 0, missed: 0, wrong: 0 };
    groups.set(name, {
      expected: group.expected + tally.expected,
      missed: group.missed + tally.missed,
      wrong: group.wrong + tally.wrong,
    });
  }
  if (summary.yakuhai) groups.set(YAKUHAI_ENTRY_NAME, summary.yakuhai);
  const rate = (item: { expected: number; missed: number }) =>
    item.expected === 0 ? 0 : item.missed / item.expected;
  const weak = [...groups.entries()]
    .map(([name, counts]): WeakYaku => ({
      name,
      ...counts,
      missesOften:
        counts.expected >= MIN_EXPECTED_FOR_MISSED &&
        rate(counts) >= MISSED_RATE_THRESHOLD,
      picksWrongly: counts.wrong >= MIN_WRONG,
    }))
    .filter((item) => item.missesOften || item.picksWrongly)
    .sort((a, b) => {
      const byMissed =
        (b.missesOften ? rate(b) : 0) - (a.missesOften ? rate(a) : 0);
      return byMissed !== 0 ? byMissed : b.wrong - a.wrong;
    })
    .slice(0, MAX_WEAK_YAKU);
  return { answers, enough, weak };
}
