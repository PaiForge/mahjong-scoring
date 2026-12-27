import { ADMIN_LOCALE } from "./format-date";

/**
 * 管理画面の件数を桁区切りで整形する
 * 管理件数フォーマット
 *
 * @param value - 件数・EXP などの整数
 */
export function formatAdminCount(value: number): string {
  return value.toLocaleString(ADMIN_LOCALE);
}
