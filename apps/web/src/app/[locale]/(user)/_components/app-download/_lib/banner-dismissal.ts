/** 閉じた日時を残す localStorage のキー */
export const BANNER_DISMISSED_AT_KEY = "app-install-banner-dismissed-at";

/**
 * 閉じてから再び出すまでの期間（30 日）
 * バナー再表示間隔
 *
 * 閉じた人に毎回出すと押し付けになり、二度と出さないとアプリの存在を
 * 忘れたままになる。iOS の Smart App Banner も閉じた後にいずれまた出す
 * （期間は Apple が公開していない）ので、それに近い長さを置いた。
 */
export const BANNER_SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * 閉じた記録から、いまバナーを出すかを決める
 * バナー再表示判定
 *
 * 読めない値（壊れた値・数値でないもの）は「閉じていない」とみなす。
 * 記録が未来の日時（端末の時計を戻した）でも、その時点から期間を数えるので
 * 最長でも記録の日時 + 期間までしか隠れない。
 *
 * @param storedValue - localStorage に残した値（`Date.now()` の文字列）。無ければ `null`
 * @param now - 現在時刻（ミリ秒）
 * @returns 出すなら `true`
 */
export function isBannerDue(storedValue: string | null, now: number): boolean {
  if (storedValue === null) return true;
  const dismissedAt = Number(storedValue);
  if (!Number.isFinite(dismissedAt)) return true;
  return now - dismissedAt >= BANNER_SNOOZE_MS;
}
