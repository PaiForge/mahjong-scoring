"use client";

import { PRACTICE_SLUG } from "@mahjong-scoring/features/practice-menu-types";
import { createChallengePlayView } from "../../_lib/create-challenge-views";
import { HanCountBoardFromQuery } from "./han-count-board-from-query";
import type { HanCountQuestionResult } from "@mahjong-scoring/features/practice/han-count/types";

export const HanCountPlayView = createChallengePlayView<HanCountQuestionResult>(
  {
    slug: PRACTICE_SLUG.hanCount,
    maxWidth: "max-w-2xl",
    renderBoard: ({
      showFeedback,
      isCountingDown,
      onAnswer,
      recordResult,
      presentQuestion,
    }) => (
      <HanCountBoardFromQuery
        showFeedback={showFeedback}
        isCountingDown={isCountingDown}
        onAnswer={onAnswer}
        onRecordResult={recordResult}
        onPresentQuestion={presentQuestion}
      />
    ),
  },
);
