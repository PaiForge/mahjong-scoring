import type { TenpaiScoreQuestion } from "@mahjong-scoring/core";
import { generateValidTenpaiScoreQuestion } from "@mahjong-scoring/core";

import { generateOrThrow } from "../../test/generate-or-throw";

/**
 * 指定した数以上の待ちを持つ出題を作る。生成器は core の実物
 * 聴牌出題フィクスチャ
 *
 * このモジュールはテスト専用。
 *
 * @param minWaits - 待ちの数の下限（飛び石の検証には 3 以上が要る）
 */
export function seedQuestion(minWaits = 2): TenpaiScoreQuestion {
  return generateOrThrow(() => {
    const question = generateValidTenpaiScoreQuestion();
    return question && question.waits.length >= minWaits ? question : undefined;
  }, 200);
}
