import {
  type SelectFeedbackState,
  showsAnswerFeedback,
} from "@mahjong-scoring/features/practice/feedback-tone";
import { getFeedbackBorderClass } from "./feedback-styles";

// web 内の import 元を変えずに済むよう、features の型をここから再 export する
export type { SelectFeedbackState };

/**
 * select 要素の共通スタイルクラスを返す
 * セレクトボックス共通スタイル
 *
 * 点数を select で答える練習・試験では、選択肢ボタンのように候補を1つずつ
 * 染め分けられない。回答した select 自身の枠と地を正誤の色にすることで、
 * 選択肢を持つ練習（符・翻・役）と同じ配色で同じタイミングの答えを返す。
 * 枠を増やさないので、手牌の盤面を
 * {@link import("../_components/feedback-frame").FeedbackFrame} で囲んだときの
 * 二重枠（狭い画面で手牌が縮む）にはならない。
 *
 * @param hasValue - 値が選択済みかどうか
 * @param feedback - 回答直後の正誤（正誤を返さない画面では省略する）
 */
export function getSelectClass(
  hasValue: boolean,
  feedback?: SelectFeedbackState,
): string {
  const showsFeedback = showsAnswerFeedback(feedback);
  // 回答を送ると select は disabled になるため、正誤を返している間だけ
  // disabled のグレーを外す（付けたままだと正誤の地の色を塗り潰す）
  const surfaceClass = showsFeedback
    ? getFeedbackBorderClass(true, feedback.lastAnswerCorrect)
    : "border-surface-400 bg-white disabled:bg-pending";

  return `w-full rounded-lg border px-2 py-3 text-sm transition-colors focus:border-ring focus:ring-2 focus:ring-ring ${surfaceClass} ${
    hasValue ? "text-surface-900" : "text-surface-400"
  }`;
}
