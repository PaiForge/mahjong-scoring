import { roleOf, winTypeOf } from "@mahjong-scoring/core";
import type { ScoreQuestionResult } from "@mahjong-scoring/features/results/score-question-result";

/**
 * 点数系練習の問題結果から点数表参照ページへのURLを生成する
 * 点数表リンクURL生成
 */
export function buildReferenceUrl(
  result: Pick<ScoreQuestionResult, "isOya" | "isTsumo" | "han" | "fu">,
): string {
  const role = roleOf(result.isOya);
  const winType = winTypeOf(result.isTsumo);
  const base = `/reference/score-table?role=${role}&winType=${winType}&han=${result.han}`;
  // 満貫以上は符に依存しないため fu を持たない。その場合は fu パラメータを付けない。
  return result.fu === undefined ? base : `${base}&fu=${result.fu}`;
}
