"use client";

import { PRACTICE_SLUG } from "@mahjong-scoring/features/practice-menu-types";
import { Suspense } from "react";

import { createTrainingView } from "../../_lib/create-challenge-views";
import type { TrainingBoardArgs } from "@mahjong-scoring/features/practice/board-props";
import { YAKU_VARIANT_RANGES } from "@mahjong-scoring/features/practice/yaku/variants";
import { useVariantQuery } from "../../_hooks/use-variant-query";
import { useSanmaRuleQuery } from "../../_hooks/use-sanma-rule-query";
import { YakuBoard } from "./yaku-board";
import { YakuGeneratingPlaceholder } from "./yaku-generating-placeholder";

/** URL のバリアント（出題範囲）と対局の形式で盤面を描く（{@link YakuPlayView} と同じ理由で境界の内側） */
function YakuBoardFromQuery({ args }: { readonly args: TrainingBoardArgs }) {
  const range = YAKU_VARIANT_RANGES[useVariantQuery(PRACTICE_SLUG.yaku)];
  const sanmaRule = useSanmaRuleQuery(PRACTICE_SLUG.yaku);

  return (
    <YakuBoard
      range={range}
      sanmaRule={sanmaRule}
      showFeedback={args.showFeedback}
      isTraining={args.isTraining}
      lastAnswerCorrect={args.lastAnswerCorrect}
      onAnswer={args.onAnswer}
    />
  );
}

export const YakuTrainingView = createTrainingView({
  slug: PRACTICE_SLUG.yaku,
  maxWidth: "max-w-2xl",
  hasSubmitButton: true,
  renderBoard: (args) => (
    <Suspense fallback={<YakuGeneratingPlaceholder />}>
      <YakuBoardFromQuery args={args} />
    </Suspense>
  ),
});
