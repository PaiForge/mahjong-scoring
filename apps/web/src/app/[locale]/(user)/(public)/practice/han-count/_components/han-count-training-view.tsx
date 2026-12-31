"use client";

import { PRACTICE_SLUG } from "@mahjong-scoring/features/practice-menu-types";
import { createTrainingView } from "../../_lib/create-challenge-views";
import { HanCountBoardFromQuery } from "./han-count-board-from-query";

export const HanCountTrainingView = createTrainingView({
  slug: PRACTICE_SLUG.hanCount,
  maxWidth: "max-w-2xl",
  renderBoard: ({ showFeedback, isTraining, onAnswer }) => (
    <HanCountBoardFromQuery
      showFeedback={showFeedback}
      isTraining={isTraining}
      onAnswer={onAnswer}
    />
  ),
});
