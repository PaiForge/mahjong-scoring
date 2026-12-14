import {
  DISPLAY_TIERS,
  MANGAN_MIN_HAN,
  clampHanToYakuman,
  scoreTierForHan,
} from "@mahjong-scoring/core";

import type { Translate } from "../../i18n/translate";
import {
  numericAnswerComparison,
  type NumericAnswerComparison,
} from "../answer-difference";

/**
 * 翻数即答練習の選択肢（1〜4翻と、満貫・跳満・倍満・三倍満・役満の区分）
 * 翻数選択肢
 *
 * 5翻以上は翻数ではなく点数の区分で答える。実戦の申告に要るのは区分までで、
 * 6翻と 7翻はどちらも跳満なので、7翻まで数え分けても点数は変わらない。
 * 和了形の点数計算の既定（`practiceHanOptions` の区分の並び）とも揃う。
 *
 * 区分の値はその区分のしきい値の翻数（満貫 5・跳満 6・倍満 8・三倍満 11・
 * 役満 13）。結果は数値の翻数のまま記録できる。区分は {@link DISPLAY_TIERS}
 * から引くので、ダブル役満は役満にまとめる（ルール設定の「ダブル役満」は
 * この練習の正解を変えない）。
 *
 * 出題盤面と遊び方デモで同じ選択肢を出すため、両者からここを引く。
 * 役翻数練習の `YAKU_HAN_OPTIONS` が 1翻刻みのままなのは、あちらが役ごとの
 * 翻数そのもの（清一色の 6翻など）を覚える練習だから。
 */
export const HAN_COUNT_OPTIONS: readonly number[] = [
  ...Array.from({ length: MANGAN_MIN_HAN - 1 }, (_, i) => i + 1),
  ...DISPLAY_TIERS.map((tier) => tier.minHan),
];

/**
 * 手の翻数を翻数即答の正解（{@link HAN_COUNT_OPTIONS} のどれか）に丸める
 * 翻数即答正解丸め
 *
 * 4翻以下はそのまま、5翻以上はその翻数が属する区分のしきい値の翻数にする
 * （7翻 → 6 = 跳満、16翻 → 13 = 役満）。
 *
 * @param han - 手の合計翻数（ドラを含む）
 */
export function toHanCountAnswer(han: number): number {
  const clamped = clampHanToYakuman(han);
  return scoreTierForHan(clamped)?.minHan ?? clamped;
}

/**
 * 翻数即答の選択肢の表記（「n翻」か区分名）
 * 翻数即答ラベル
 *
 * 回答フォーム・遊び方デモ・問題別一覧で表記を揃えるため、翻数即答の答えを
 * 表示する箇所はすべてここを通す。
 *
 * @param han - {@link HAN_COUNT_OPTIONS} の値（区分はしきい値の翻数）
 * @param t - `hanCountChallenge` の翻訳関数
 */
export function hanCountOptionLabel(
  han: number,
  t: (key: string, values?: Record<string, number>) => string,
): string {
  const tier = scoreTierForHan(clampHanToYakuman(han));
  // 辞書キーの例: tierOption.mangan / tierOption.yakuman
  return tier === undefined
    ? t("hanOption", { count: han })
    : t(`tierOption.${tier.key}`);
}

/**
 * 翻数即答の答え合わせの対比（正解・回答・過不足）を組む
 * 翻数即答回答対比
 *
 * 過不足は正解と回答がどちらも 4翻以下のときだけ出す。区分の値はしきい値の
 * 翻数なので、跳満（6）と倍満（8）の差を「+2翻」と書くと、2翻多く数えたと
 * 読めてしまう（7翻を倍満と答えたなら 1翻の差）。区分が絡む食い違いは
 * 正解と回答の区分名を見比べれば足りる。
 *
 * @param correctHan - 正解（{@link toHanCountAnswer} で丸めた値）
 * @param userHan - 回答（無回答なら undefined）
 * @param t - `hanCountChallenge` の翻訳関数
 */
export function hanCountAnswerComparison(
  correctHan: number,
  userHan: number | undefined,
  t: Translate,
): NumericAnswerComparison {
  const comparison = numericAnswerComparison(
    correctHan,
    userHan,
    (value) => hanCountOptionLabel(value, t),
    (value) => t("hanOption", { count: value }),
  );
  const bothNumbered =
    userHan !== undefined &&
    correctHan < MANGAN_MIN_HAN &&
    userHan < MANGAN_MIN_HAN;
  return bothNumbered ? comparison : { ...comparison, difference: undefined };
}
