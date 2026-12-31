"use client";

import { PRACTICE_SLUG } from "@mahjong-scoring/features/practice-menu-types";
import { Suspense } from "react";

import { createTrainingView } from "../../_lib/create-challenge-views";
import type { TrainingBoardArgs } from "@mahjong-scoring/features/practice/board-props";
import { YakuHanBoard } from "./yaku-han-board";
import { YakuHanGeneratingPlaceholder } from "./yaku-han-generating-placeholder";
import { useVariantQuery } from "../../_hooks/use-variant-query";
import { useSanmaRuleQuery } from "../../_hooks/use-sanma-rule-query";
import { YAKU_HAN_VARIANT_RANGES } from "@mahjong-scoring/features/practice/yaku-han/variants";

/** URL のバリアント（出題範囲）と対局の形式で盤面を描く（{@link YakuHanPlayView} と同じ理由で境界の内側） */
function YakuHanBoardFromQuery({ args }: { readonly args: TrainingBoardArgs }) {
  const range = YAKU_HAN_VARIANT_RANGES[useVariantQuery(PRACTICE_SLUG.yakuHan)];
  const sanmaRule = useSanmaRuleQuery(PRACTICE_SLUG.yakuHan);

  return (
    <YakuHanBoard
      showFeedback={args.showFeedback}
      range={range}
      sanmaRule={sanmaRule}
      onAnswer={args.onAnswer}
    />
  );
}

export const YakuHanTrainingView = createTrainingView({
  slug: PRACTICE_SLUG.yakuHan,
  maxWidth: "max-w-2xl",
  renderBoard: (args) => (
    <Suspense fallback={<YakuHanGeneratingPlaceholder />}>
      <YakuHanBoardFromQuery args={args} />
    </Suspense>
  ),
});
