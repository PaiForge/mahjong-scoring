import type { ScoreTableAnswer } from "@mahjong-scoring/core";

/**
 * トレーニングで開示する正解の点数（`RevealedScoreAnswer`）の props（web とアプリで共有）
 * 正解開示表示props
 *
 * 点数を答える練習（点数表早引き・点数計算）は選択肢を持たないため、回答の
 * フィードバックだけでは正解値が分からない。「わからない」と不正解のあとに
 * 出題文の行と差し替えて出す。値は押せない文字で、点数表の位置は答え合わせの
 * 面の「点数表を確認」が抜粋で見せる。
 */
export interface RevealedScoreAnswerProps {
  /** 開示する正解の点数 */
  readonly answer: ScoreTableAnswer;
  /** `revealedAnswer` / `pointSuffix` / `all` キーを持つ翻訳名前空間 */
  readonly translationNamespace: string;
}
