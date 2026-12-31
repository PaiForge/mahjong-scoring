import { PRACTICE_SLUG } from "@mahjong-scoring/features/practice-menu-types";
import {
  parseHanCountResults,
  type HanCountQuestionResult,
} from "@mahjong-scoring/features/practice/han-count/types";

import { useTableMode } from "../../../hooks/use-table-mode";
import {
  createChallengePlayView,
  createTrainingView,
} from "../../create-practice-views";
import type { PracticeScreens } from "../../practice-screens";
import { HanCountBoard } from "./han-count-board";
import { HanCountProblemList } from "./han-count-problem-list";

/** 問題方式の見本。実際の盤面を、選んでいるモード（四麻 / 三麻）で 1 問出す */
function HanCountDemo() {
  const { sanmaRule } = useTableMode();
  return (
    <HanCountBoard
      sanmaRule={sanmaRule}
      showFeedback={false}
      onAnswer={() => undefined}
    />
  );
}

/** 翻数即答の画面一式 */
export const hanCountScreens: PracticeScreens = {
  Play: createChallengePlayView<HanCountQuestionResult>({
    slug: PRACTICE_SLUG.hanCount,
    renderBoard: (args, { sanmaRule }) => (
      <HanCountBoard
        sanmaRule={sanmaRule}
        showFeedback={args.showFeedback}
        isCountingDown={args.isCountingDown}
        onAnswer={args.onAnswer}
        onRecordResult={args.recordResult}
        onPresentQuestion={args.presentQuestion}
      />
    ),
  }),
  Training: createTrainingView({
    slug: PRACTICE_SLUG.hanCount,
    renderBoard: (args, { sanmaRule }) => (
      <HanCountBoard
        sanmaRule={sanmaRule}
        showFeedback={args.showFeedback}
        onAnswer={args.onAnswer}
      />
    ),
  }),
  Demo: HanCountDemo,
  ProblemList: ({ results }) => (
    <HanCountProblemList results={parseHanCountResults(results)} />
  ),
};
