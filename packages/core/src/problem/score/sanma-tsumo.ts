import { getPaymentTotal } from "@pai-forge/riichi-mahjong";
import { isOya } from "../../core/kaze";
import { recalculateScore } from "../../score/calculator";
import type { ScoreQuestion } from "./types";

/**
 * 三麻のツモの合計と、同じ手を四麻でツモったときの合計
 * 三麻ツモの合計
 */
export interface SanmaTsumoTotals {
  /** 三麻で受け取る合計（2 人ぶん） */
  readonly total: number;
  /** 同じ翻・符を四麻でツモったときの合計（3 人ぶん） */
  readonly yonmaTotal: number;
}

/**
 * 三麻のツモの問題から、受け取る合計と四麻との差を出すための値を求める
 * 三麻ツモの合計解決
 *
 * ツモ損（北家の分を誰も払わない）は、三麻の点数でいちばん間違えやすい所。
 * 解説が「子 2000 + 親 4000 = 6000 点、四麻より 2000 点少ない」と示せるよう、
 * 合計と四麻の合計を対で返す。
 *
 * 合計は支払いが持つ人数（`koPayerCount`）からライブラリが求める。子と親の額に
 * 人数を掛ける式をアプリで持つと、支払い方式を足したとき（北家の分を折半する
 * 三麻）に黙ってずれる。四麻の合計は、同じ翻・符・役満の数を四麻の支払い方式で
 * 計算し直して得る（差を「北家の分」と決め打ちしない）。
 *
 * @returns 三麻のツモの問題なら合計の対。四麻の問題・ロンの問題は undefined
 */
export function resolveSanmaTsumoTotals(
  question: Pick<
    ScoreQuestion,
    "sanma" | "isTsumo" | "jikaze" | "answer" | "ruleConfig"
  >,
): SanmaTsumoTotals | undefined {
  if (question.sanma === undefined || !question.isTsumo) return undefined;
  const { answer, jikaze, ruleConfig } = question;
  const yonma = recalculateScore(answer, answer.han, {
    isTsumo: true,
    isOya: isOya(jikaze),
    ruleConfig: { ...ruleConfig, tsumoPayment: "yonma" },
  });
  return {
    total: getPaymentTotal(answer.payment),
    yonmaTotal: getPaymentTotal(yonma.payment),
  };
}
