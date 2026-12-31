import {
  ALL_VARIANT,
  PRACTICE_SLUG,
  resolvePracticeVariant,
} from "@mahjong-scoring/features/practice-menu-types";
import {
  parseYakuResults,
  type YakuQuestionResult,
} from "@mahjong-scoring/features/practice/yaku/types";
import { YAKU_VARIANT_RANGES } from "@mahjong-scoring/features/practice/yaku/variants";

import { useTableMode } from "../../../hooks/use-table-mode";
import {
  createChallengePlayView,
  createTrainingView,
} from "../../create-practice-views";
import type { PracticeScreens } from "../../practice-screens";
import { YakuBoard } from "./yaku-board";
import { YakuProblemList } from "./yaku-problem-list";

/** バリアント（正規化済み）から出題範囲を引く */
function rangeOf(variant: string) {
  return YAKU_VARIANT_RANGES[
    resolvePracticeVariant(PRACTICE_SLUG.yaku, variant)
  ];
}

/** 問題方式の見本。実際の盤面を、選んでいるモード（四麻 / 三麻）で 1 問出す */
function YakuDemo() {
  const { sanmaRule } = useTableMode();
  return (
    <YakuBoard
      range={YAKU_VARIANT_RANGES[ALL_VARIANT]}
      sanmaRule={sanmaRule}
      showFeedback={false}
      onAnswer={() => undefined}
    />
  );
}

/** 役の選択の画面一式 */
export const yakuScreens: PracticeScreens = {
  Play: createChallengePlayView<YakuQuestionResult>({
    slug: PRACTICE_SLUG.yaku,
    renderBoard: (args, props) => (
      <YakuBoard
        range={rangeOf(props.variant)}
        sanmaRule={props.sanmaRule}
        showFeedback={args.showFeedback}
        isCountingDown={args.isCountingDown}
        lastAnswerCorrect={args.lastAnswerCorrect}
        onAnswer={args.onAnswer}
        onRecordResult={args.recordResult}
        onPresentQuestion={args.presentQuestion}
      />
    ),
  }),
  Training: createTrainingView({
    slug: PRACTICE_SLUG.yaku,
    renderBoard: (args, props) => (
      <YakuBoard
        range={rangeOf(props.variant)}
        sanmaRule={props.sanmaRule}
        showFeedback={args.showFeedback}
        isTraining={args.isTraining}
        lastAnswerCorrect={args.lastAnswerCorrect}
        onAnswer={args.onAnswer}
      />
    ),
  }),
  Demo: YakuDemo,
  ProblemList: ({ results }) => (
    <YakuProblemList results={parseYakuResults(results)} />
  ),
};
