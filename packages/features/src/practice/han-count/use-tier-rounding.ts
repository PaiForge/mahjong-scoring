"use client";

import { useTranslations } from "use-intl";
import type { YakuDetail } from "@mahjong-scoring/core";

import { buildTierRounding, type TierRounding } from "./tier-rounding";

/**
 * 翻数即答の正解を区分に丸めた結論の行を辞書から引くフック
 * 区分丸め（翻数即答）
 *
 * 組み立てと出す条件は {@link buildTierRounding}。辞書は use-intl から
 * 読むので、web（next-intl の Provider）とモバイルのどちらでも同じに動く。
 *
 * @param yakuDetails - 役の内訳（ドラ・裏ドラを含む）
 * @param correctHan - 正解（`toHanCountAnswer` で丸めた後）
 */
export function useTierRounding(
  yakuDetails: readonly YakuDetail[],
  correctHan: number,
): TierRounding | undefined {
  const t = useTranslations("hanCountChallenge");
  return buildTierRounding(yakuDetails, correctHan, t);
}
