import { isYakumanHan } from "@mahjong-scoring/core";

/**
 * 翻数の選択肢の表記（「n翻」か「役満」）
 * 翻数ラベル
 *
 * 役翻数練習の回答フォーム・問題別一覧で表記を揃えるため、選択肢の翻数を
 * 表示する箇所はすべてここを通す。13翻以上はすべて役満（数え役満・
 * ダブル役満含む）なので「役満」と表記する。
 *
 * 翻数即答は 5翻以上を区分名（満貫・跳満…）で答えるので、こちらではなく
 * `han-count/han-options.ts` の `hanCountOptionLabel` を通す。
 *
 * @param t - `hanOption` / `yakuman` キーを持つ翻訳関数（yakuHanChallenge）
 */
export function hanOptionLabel(
  han: number,
  t: (key: string, values?: Record<string, number>) => string,
): string {
  return isYakumanHan(han) ? t("yakuman") : t("hanOption", { count: han });
}
