import type { TableFormat } from "@mahjong-scoring/core";

import {
  practiceMenuBySlug,
  type PracticeMenuSlug,
} from "../practice-menu-types";
import { listedPracticeMenus, type PracticeMenu } from "./catalog";

/**
 * その練習を、その対局の形式で出題できるか
 * 練習の形式対応判定
 *
 * 四麻はすべての練習を出せる。三麻に対応した練習はレジストリの `supportsSanma` が
 * 決め、ここに一覧を持たない — URL に `?table=` を付ける側（`routes.ts`）も同じ欄を
 * 見るので、三麻の一覧に並ぶのに四麻の問題が始まる、という食い違いが起きない。
 *
 * 記録の残る練習（レジストリの slug）だけの判定。終わりの無い点数計算は slug が
 * 無く、和了形は三麻に対応し、聴牌形は四麻だけ（それぞれの画面が直接書く）。
 */
export function practiceSupportsTableFormat(
  slug: PracticeMenuSlug,
  tableFormat: TableFormat,
): boolean {
  return tableFormat === "yonma" || practiceMenuBySlug(slug).supportsSanma;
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
