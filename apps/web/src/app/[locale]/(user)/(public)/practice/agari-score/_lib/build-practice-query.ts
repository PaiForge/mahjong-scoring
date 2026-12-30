import type { SanmaRuleId, ScoreRange } from "@mahjong-scoring/core";
import {
  TABLE_PARAM,
  tableTokenOf,
} from "@mahjong-scoring/features/practice/score/table-param";
import {
  RANGE_PARAM,
  RANGE_TOKEN_MANGAN_PLUS,
  RANGE_TOKEN_NON_MANGAN,
} from "../../_lib/range-params";
import {
  ROLE_PARAM,
  ROLE_TOKEN_KO,
  ROLE_TOKEN_OYA,
} from "../../_lib/role-params";
import { YAKU_PARAM, yakuTokenOf } from "./yaku-filter-params";

/**
 * 設定画面の値のうち、play ページの URL に載せるもの。答え方（役・翻数と符・
 * 5翻以上の答え方・満貫以上の符）は持たない（{@link buildScorePracticeQuery}）
 */
export interface ScorePracticeQueryInput {
  readonly measureTime: boolean;
  readonly targetScoreRanges: readonly ScoreRange[];
  readonly includeParent: boolean;
  readonly includeChild: boolean;
  readonly targetYaku: readonly string[];
  /** 三麻で出題するときの三麻のルール。四麻なら undefined（省略可） */
  readonly sanmaRule?: SanmaRuleId;
}

/**
 * 点数計算練習の設定を play ページのクエリに組む
 * 練習設定のクエリ化
 *
 * 読む側は `parseGeneratorOptionsFromParams` / `parseMeasureTimeFromParams`。
 *
 * - 答え方（役・翻数と符・5翻以上の答え方・満貫以上の符）は載せない。盤面は
 *   保存した設定ストアから読む。URL に載せると、解答中に答え方を切り替えたとき
 *   URL が変わり、盤面が出題し直して成績を戻し無料枠を 1 回消費する（理由の全文は
 *   `parseMeasureTimeFromParams`）。以前の URL に残る答え方のパラメータは読む側が無視する
 * - 回答時間の計測は Pro の特典。Pro でなければ付けない（保存された値は
 *   Pro になったときに生きる）
 * - 点数帯は両方選んだ（= 絞らない）ときは載せない
 * - 役の絞り込みは聴牌形の点数計算では持たない（`includeYakuFilter`）
 * - 対局の形式は三麻のときだけ載せる（`table=sanma-tenhou`）。四麻は載せず、
 *   今までの URL と同じになる
 *
 * @returns `?` を除いたクエリ文字列。空なら何も載せない
 */
export function buildScorePracticeQuery(
  input: ScorePracticeQueryInput,
  options: {
    readonly hasPracticeTools: boolean;
    readonly includeYakuFilter: boolean;
  },
): string {
  const params = new URLSearchParams();
  if (input.measureTime && options.hasPracticeTools) params.set("measure", "1");
  const { targetScoreRanges } = input;
  if (targetScoreRanges.length > 0 && targetScoreRanges.length < 2) {
    if (targetScoreRanges.includes("nonMangan"))
      params.append(RANGE_PARAM, RANGE_TOKEN_NON_MANGAN);
    if (targetScoreRanges.includes("manganPlus"))
      params.append(RANGE_PARAM, RANGE_TOKEN_MANGAN_PLUS);
  }
  if (input.includeParent) params.append(ROLE_PARAM, ROLE_TOKEN_OYA);
  if (input.includeChild) params.append(ROLE_PARAM, ROLE_TOKEN_KO);
  if (options.includeYakuFilter) {
    for (const name of input.targetYaku) {
      const token = yakuTokenOf(name);
      if (token !== undefined) params.append(YAKU_PARAM, token);
    }
  }
  const tableToken = tableTokenOf(input.sanmaRule);
  if (tableToken !== undefined) params.set(TABLE_PARAM, tableToken);
  return params.toString();
}
