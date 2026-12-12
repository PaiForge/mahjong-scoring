import { useLocalSearchParams } from "expo-router";
import { lessonScorePractice } from "@mahjong-scoring/features/practice/score/lesson-practices";

import { AgariScoreBoard } from "../../../../practice/endless/agari-score/agari-score-board";

/**
 * 和了形の点数計算 プレイ
 *
 * @description
 * 時計もミス上限も無く繰り返し解く練習の本体。設定に応じて役・翻・符・点数を
 * 答え、正誤と内訳を確認する。記録は残らない。レッスンの「関連する練習」から
 * 開いたとき（`?lesson=<章の slug>`）は、その章の絞り込み（七対子だけ等）で出題する
 * （web は同じ絞り込みをクエリの `yaku` / `ranges` / `hand` で受ける）。
 * 回答する項目（役・翻数と符）はヘッダー右の切り替えでいつでも変えられ、保存した
 * 設定に書く（関連問題から開いたときも保存した答え方で始まる）。
 *
 * @flow
 * 1. 開いたときの設定（または章の絞り込み）で問題を生成
 * 2. 手牌と条件を見て役・翻・符・点数を回答（ヘッダー右の切り替えで回答する
 *    項目を変えると、この問題の入力をやり直す。答え合わせ中なら次の問題から効く）
 * 3. 答え合わせの後「次の問題へ」（自動で次へなら正解で即座に次の問題）
 * 4. 「終了する」で設定画面へ戻る
 */
export default function ScorePlayPage() {
  const { lesson, problem, attempt } = useLocalSearchParams<{
    lesson?: string;
    problem?: string;
    attempt?: string;
  }>();
  return (
    <AgariScoreBoard
      key={attempt ?? problem ?? lesson}
      relatedProblem={problem}
      pick={lessonScorePractice(lesson)?.pick}
    />
  );
}
