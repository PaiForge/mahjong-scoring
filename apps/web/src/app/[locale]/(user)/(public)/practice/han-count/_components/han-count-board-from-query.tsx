"use client";

import { Suspense, useMemo } from "react";
import type { RecordingPracticeBoardProps } from "@mahjong-scoring/features/practice/board-props";
import { hanCountGenerateOptions } from "@mahjong-scoring/features/practice/han-count/generate-options";
import type { HanCountQuestionResult } from "@mahjong-scoring/features/practice/han-count/types";
import { useGeneratedScoreQuestion } from "@mahjong-scoring/features/practice/use-generated-score-question";
import { PRACTICE_SLUG } from "@mahjong-scoring/features/practice-menu-types";
import { useSanmaRuleQuery } from "../../_hooks/use-sanma-rule-query";
import { HanCountBoard } from "./han-count-board";
import { HanCountGeneratingPlaceholder } from "./han-count-generating-placeholder";

type HanCountBoardFromQueryProps =
  RecordingPracticeBoardProps<HanCountQuestionResult>;

/**
 * URL の対局の形式（`?table=`）で出題する翻数即答の盤面
 * 翻数即答の出題盤面
 *
 * チャレンジ・トレーニング両モードで共有する。形式を `useSearchParams()` で
 * 読むため、静的ルートではこの境界の内側だけがクライアント描画になる。
 */
export function HanCountBoardFromQuery(props: HanCountBoardFromQueryProps) {
  return (
    <Suspense fallback={<HanCountGeneratingPlaceholder />}>
      <GeneratedHanCountBoard {...props} />
    </Suspense>
  );
}

function GeneratedHanCountBoard(props: HanCountBoardFromQueryProps) {
  const sanmaRule = useSanmaRuleQuery(PRACTICE_SLUG.hanCount);
  const generateOptions = useMemo(
    () => hanCountGenerateOptions(sanmaRule),
    [sanmaRule],
  );
  return (
    <HanCountBoard {...useGeneratedScoreQuestion(generateOptions)} {...props} />
  );
}
