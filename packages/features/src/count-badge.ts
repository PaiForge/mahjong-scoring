/**
 * 件数のバッジに出す文字
 *
 * web のヘッダーのベル・モバイルの未読数バッジ・管理画面のサイドバーの未対応件数が
 * 同じ上限で件数を丸めるためにここに置く（バッジの見た目は各アプリに残す）。
 */

/** これを超える件数は「99+」にまとめる（バッジが件数で横に伸びないように） */
const COUNT_BADGE_CAP = 99;

/**
 * 件数をバッジに出す文字にする
 * 件数バッジの表記
 *
 * 99 以下はその数のまま、99 を超えたら `"99+"`。0 件のときにバッジを出すかは
 * 呼び出し側が決める。
 *
 * @param count - 出す件数
 */
export function countBadgeLabel(count: number): string {
  return count > COUNT_BADGE_CAP
    ? `${String(COUNT_BADGE_CAP)}+`
    : String(count);
}
