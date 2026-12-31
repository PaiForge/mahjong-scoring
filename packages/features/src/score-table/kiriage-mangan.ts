import type { TableFormat } from "@mahjong-scoring/core";

/**
 * その対局の形式の点数表で、切り上げ満貫（30符4翻・60符3翻を満貫にする）を採るか
 * 点数表の切り上げ満貫採否
 *
 * 四麻は端末のルール設定に従う。三麻のルール（天鳳・雀魂）はどれも切り上げ満貫を
 * 採らないので、端末の設定に関わらず採らない。問題が手元にあるときは、その問題が
 * 持つルールで決める `questionUsesKiriageMangan`（`practice/score/`）を使う。
 *
 * @param tableFormat - 点数表の対局の形式
 * @param deviceSetting - 端末のルール設定の切り上げ満貫
 */
export function tableUsesKiriageMangan(
  tableFormat: TableFormat,
  deviceSetting: boolean,
): boolean {
  return deviceSetting && tableFormat !== "sanma";
}
