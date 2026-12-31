import { DailyProblemScreen } from "../../../daily-problem/daily-problem-board";

/**
 * 三麻の本日の問題
 *
 * @description
 * 全員に同じ三麻の和了形の点数計算 1 問を 1 日 1 問解く画面（web の
 * `/daily-problem/sanma`）。四麻の本日の問題（`/daily-problem`）とは別の 1 問で、記録も
 * 別に残る。採点は設定の「三麻で使うルール」で行う。ほかの動きは四麻と同じ。
 *
 * @flow
 * 1. 三麻のホームの「本日の問題（三麻）」の「解く」/「もう一度解く」で開く
 * 2. 手牌と状況を見て翻数・符・点数を回答（または「わからない」で答えを見る）
 * 3. 答え合わせの後、「もっと解く」から和了形の点数計算の設定画面へ、または
 *    「ホームへ戻る」/ × でホームへ
 */
export default function SanmaDailyProblemPage() {
  return <DailyProblemScreen tableFormat="sanma" />;
}
