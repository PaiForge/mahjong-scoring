/**
 * 和了形・聴牌形の点数計算で、いまの問題に効く答え方（役・翻数と符を問うか等）を決める
 *
 * 答え方は解答中の画面で切り替えられる。切り替えが効く時点は次のとおり:
 *
 * - 答え合わせの前: その問題から効き、入力はやり直しになる（和了形は回答欄を
 *   `answerModeKey` を key にして作り直し、聴牌形のマスの段階は当てはめたマスを
 *   全部消す）。入力を残す案は採らない。点数だけを問う設定は選んだ瞬間に送信
 *   するので、そこへ切り替えると選び済みの点数が送られず「回答する」も無い状態に
 *   なる（select は同じ値を選び直しても change が出ない）。聴牌形は古い答え方で
 *   当てはめたマスを新しい答え方で判定すると不当に不正解になる。入力は数タップで、
 *   切り替えるのは通常入力の前なので、やり直しの負担は小さい
 * - 答え合わせ中（和了形の `isAnswered`・聴牌形の `phase === "result"`）: 次の
 *   問題から効く。表示中の答え合わせは判定したときの答え方で描く — 新しい答え方で
 *   描くと、判定時に問われていなかった欄が不正解に見える
 *
 * React に依存しない純粋な部分だけをここに置く（フックは
 * `use-question-answer-mode.ts`）。
 */
import type { ScorePracticeModeFlags } from "./generator-options";

/**
 * 答え方の 4 値を並べた安定な文字列
 *
 * 回答欄の `key` に使い、答え方が変わったら欄を作り直して入力をやり直させる。
 * 値の比較にも使う（オブジェクトの参照が変わっても中身が同じなら同じ文字列）。
 */
export function answerModeKey(mode: ScorePracticeModeFlags): string {
  return [
    mode.requireYaku,
    mode.requireHanFu,
    mode.exactHan,
    mode.requireFuForMangan,
  ]
    .map((flag) => (flag ? "1" : "0"))
    .join("");
}

/**
 * いまの問題に効く答え方を、保持中の値と保存した設定から決める
 *
 * 答え合わせ中（`isLocked`）は保持中の `held` を返し続ける（表示中の答え合わせを
 * 判定したときの答え方で描くため）。そうでなければ保存した設定 `saved` に従う。
 * 中身が `held` と同じなら `held` の参照をそのまま返し、呼び出し側が参照の比較で
 * 「変わっていない」と判断できるようにする。
 */
export function heldAnswerMode(
  held: ScorePracticeModeFlags,
  saved: ScorePracticeModeFlags,
  isLocked: boolean,
): ScorePracticeModeFlags {
  if (isLocked) return held;
  return answerModeKey(held) === answerModeKey(saved) ? held : saved;
}
