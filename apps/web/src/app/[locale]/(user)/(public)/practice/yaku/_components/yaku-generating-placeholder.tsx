"use client";

import { useTranslations } from "next-intl";
import { QuestionGeneratingPlaceholder } from "../../_components/question-generating-placeholder";

/**
 * 役の選択の出題準備中プレースホルダ
 * 役選択生成中表示
 *
 * URL の出題範囲はクライアントで読むため、盤面はハイドレーション後にしか
 * 描けない。プリレンダー HTML にはこれを出しておく。盤面が問題を作る前に
 * 出すもの（`YakuBoard` の中）と同じ文言・同じ高さにして、入れ替わりで
 * 盤面の丈を変えない。
 */
export function YakuGeneratingPlaceholder() {
  const t = useTranslations("yaku");
  return (
    <QuestionGeneratingPlaceholder label={t("generating")} boardHeight="yaku" />
  );
}
