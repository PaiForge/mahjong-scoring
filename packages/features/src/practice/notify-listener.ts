/**
 * 練習の外へ知らせるコールバックを、失敗しても練習を止めずに呼ぶ
 * 練習通知
 *
 * 問題の蓄積・苦手な役の記録のような付随する処理へ渡す通知に使う。呼ぶ側は出題や
 * 判定を先に済ませてから知らせるので、通知が投げても `console.warn` に残すだけにする。
 * 渡す値の組み立ても `notify` の中で行えば、組み立ての失敗も同じ扱いになる。
 *
 * @param name - コールバックの名前（ログに出す）
 * @param notify - 通知の本体
 */
export function notifyListener(name: string, notify: () => void): void {
  try {
    notify();
  } catch (error) {
    console.warn(`${name} failed`, error);
  }
}
