import type { TableFormat } from "@mahjong-scoring/core";

import type { PracticeMenuSlug } from "../practice-menu-types";
import { listedPracticeMenus, type PracticeMenu } from "./catalog";

/**
 * 三麻で出題できる練習
 * 三麻対応の練習
 *
 * 記録の残る練習（レジストリの slug）だけを持つ。終わりの無い点数計算は slug が
 * 無く、和了形は三麻に対応し、聴牌形は四麻だけ（それぞれの画面が直接書く）。
 *
 * 三麻のモードの一覧・ホームに並ぶのはここに載せた練習だけ。四麻はすべての練習を
 * 出せるので一覧を持たない。載せる条件は、play と training が `?table=` を読んで
 * 三麻で出題し、記録が四麻と分かれていること。先に載せると、三麻の一覧から四麻の
 * 問題が始まる。
 */
const SANMA_PRACTICES: ReadonlySet<PracticeMenuSlug> = new Set([]);

/**
 * その練習を、その対局の形式で出題できるか
 * 練習の形式対応判定
 */
export function practiceSupportsTableFormat(
  slug: PracticeMenuSlug,
  tableFormat: TableFormat,
): boolean {
  return tableFormat === "yonma" || SANMA_PRACTICES.has(slug);
}

/**
 * その対局の形式の練習一覧に並べる練習を、一覧の順で返す
 * 形式別の一覧掲載練習
 *
 * 四麻は {@link listedPracticeMenus} と同じ。
 */
export function listedPracticeMenusFor(
  tableFormat: TableFormat,
): readonly PracticeMenu[] {
  return listedPracticeMenus().filter((menu) =>
    practiceSupportsTableFormat(menu.slug, tableFormat),
  );
}
