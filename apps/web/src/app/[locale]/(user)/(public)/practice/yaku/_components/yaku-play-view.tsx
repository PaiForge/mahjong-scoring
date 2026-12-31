"use client";

import { PRACTICE_SLUG } from "@mahjong-scoring/features/practice-menu-types";
import { Suspense } from "react";

import { createChallengePlayView } from "../../_lib/create-challenge-views";
import type { ChallengeBoardArgs } from "@mahjong-scoring/features/practice/board-props";
import type { YakuQuestionResult } from "@mahjong-scoring/features/practice/yaku/types";
import { YAKU_VARIANT_RANGES } from "@mahjong-scoring/features/practice/yaku/variants";
import { useVariantQuery } from "../../_hooks/use-variant-query";
import { useSanmaRuleQuery } from "../../_hooks/use-sanma-rule-query";
import { YakuBoard } from "./yaku-board";
import { YakuGeneratingPlaceholder } from "./yaku-generating-placeholder";

/**
 * URL のバリアント（出題範囲）と対局の形式で盤面を描く
 *
 * どちらも `useSearchParams()` で読むため、静的ルートではこのサブツリーだけが
 * クライアント描画になる。シェル（タイトル・タイマー・ライフ）は
 * プリレンダーされたまま残る。
 */
function YakuBoardFromQuery({
  args,
}: {
  readonly args: ChallengeBoardArgs<YakuQuestionResult>;
}) {
  const range = YAKU_VARIANT_RANGES[useVariantQuery(PRACTICE_SLUG.yaku)];
  const sanmaRule = useSanmaRuleQuery(PRACTICE_SLUG.yaku);

  return (
    <YakuBoard
      range={range}
      sanmaRule={sanmaRule}
      showFeedback={args.showFeedback}
      isCountingDown={args.isCountingDown}
      lastAnswerCorrect={args.lastAnswerCorrect}
      onAnswer={args.onAnswer}
      onRecordResult={args.recordResult}
      onPresentQuestion={args.presentQuestion}
    />
  );
}

export const YakuPlayView = createChallengePlayView<
  YakuQuestionResult,
  Record<string, never>
>({
  slug: PRACTICE_SLUG.yaku,
  maxWidth: "max-w-2xl",
  renderBoard: (args) => (
    <Suspense fallback={<YakuGeneratingPlaceholder />}>
      <YakuBoardFromQuery args={args} />
    </Suspense>
  ),
});
