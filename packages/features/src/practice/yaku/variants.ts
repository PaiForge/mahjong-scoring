import type { YakuRange } from "@mahjong-scoring/core";
import type { PracticeVariantOf } from "@mahjong-scoring/features/practice-menu-types";

/**
 * 役選択練習のバリアント → 出題範囲
 * 役選択バリアント表
 *
 * バリアントの語彙はレジストリ（`variants`）、出題範囲の語彙は core の
 * `YakuRange`。両者を結ぶ唯一の表で、レジストリにバリアントを足すと
 * ここが埋まるまでコンパイルエラーになる。
 */
export const YAKU_VARIANT_RANGES: Readonly<
  Record<PracticeVariantOf<"yaku">, YakuRange>
> = {
  one_han: "one-han",
  two_han_plus: "two-han-plus",
  all: "all",
};
