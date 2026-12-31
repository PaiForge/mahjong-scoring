import type { SanmaRuleId } from "@mahjong-scoring/core";

/**
 * 記録が残るチャレンジを端末ローカルのルール設定から独立させる
 * ルール境界の固定
 *
 * `/preferences` のルール設定（切り上げ満貫・ダブル役満の形・複合役満）は
 * 端末ごとの永続値で、`leaderboard_key` には載せない（端末を変えた瞬間に
 * 記録が別の土俵へ飛ぶため）。その代わり、記録が残るチャレンジでは
 * 設定の採否で有利不利が出ないよう次の 2 つを固定する:
 *
 * 1. **出題** — 設定次第で正解が割れる手（30符4翻・60符3翻、
 *    四暗刻単騎・複合役満等）を出題から落とす。昇級試験と同じ手法
 *    （`excludeKiriageBoundary` / `excludeYakumanRuleBoundary`）
 * 2. **選択肢** — 点数の select を設定に依らない集合にする
 *    （切り上げ満貫 ON で 3 翻の選択肢が広がる、ダブル役満 ON で 64000 が
 *    増える、といった差を消す）。境界の手を出さない以上、正解がその差の
 *    中に落ちることはない
 *
 * トレーニングは記録が残らないので設定どおりに出題・採点し、境界の手も
 * 出す（連風牌4符も含め、自分のルールで練習できることを優先する）。
 *
 * 連風牌4符は固定しない。1 択が別の 1 択に変わるだけで難易度が動かないため、
 * 設定どおりに採点して同じ土俵に載せる。
 *
 * 表示設定の子ツモの入力方式（組の 1 つの select か、子から / 親からの
 * 2 つか）も固定しない。選択肢の数が変わる点ではここで固定する差と同じ
 * 種類だが、入力方式による難易度差を許容して同じ土俵に載せると明示的に
 * 決めた（理由と過去記録との違いは `settings/ko-tsumo-input.ts`）。
 *
 * **三麻** も同じ考え方で、割れる相手が端末の設定から三麻のルール（天鳳 /
 * 雀魂）に変わる。三麻の記録はルールでは分けず練習ごとに 1 つの土俵に載せる
 * ので（`challenge/record-board.ts`）、ルールで正解が割れる手を出題から落とす。
 * 2 つのルールで違うのはダブル役満の形だけで、連風牌・切り上げ満貫・複合役満は
 * 同じ。端末のルール設定は三麻では読まない。割れないことは
 * `rule-boundary.test.ts` が実際の出題で確かめるので、ルールを足して割れ方が
 * 増えたらそこで落ちる。
 */

/** 生成オプションのうち、境界の手を落とすフラグ */
export interface RuleBoundaryExclusions {
  readonly excludeKiriageBoundary: boolean;
  readonly excludeYakumanRuleBoundary: boolean;
}

/**
 * モードに応じた境界除外フラグ
 * 境界除外フラグ
 *
 * チャレンジ（`isTraining` が false）で境界の手を落とし、トレーニングでは
 * 落とさない。点数計算系の盤面は生成オプションにこれを展開する。
 *
 * 三麻は役満の境界だけを落とす。切り上げ満貫はどの三麻のルールも採らないので、
 * 30符4翻・60符3翻の正解は割れない。
 *
 * @param sanmaRule - 三麻で出題するルール。四麻は undefined
 */
export function ruleBoundaryExclusions(
  isTraining: boolean,
  sanmaRule?: SanmaRuleId,
): RuleBoundaryExclusions {
  return {
    excludeKiriageBoundary: !isTraining && sanmaRule === undefined,
    excludeYakumanRuleBoundary: !isTraining,
  };
}
