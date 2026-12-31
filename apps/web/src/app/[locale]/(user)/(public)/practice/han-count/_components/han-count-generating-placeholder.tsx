"use client";

import { useTranslations } from "next-intl";
import { QuestionGeneratingPlaceholder } from "../../_components/question-generating-placeholder";

/**
 * 翻数即答の出題準備中プレースホルダ
 * 翻数即答生成中表示
 *
 * 盤面が問題を作る前と、URL の対局の形式を読む境界の待ちの両方が出す。同じ
 * 文言・同じ高さにして、入れ替わりで盤面の丈を変えない。
 */
export function HanCountGeneratingPlaceholder() {
  const t = useTranslations("hanCountChallenge");
  return (
    <QuestionGeneratingPlaceholder
      label={t("generating")}
      boardHeight="hanCount"
    />
  );
}
