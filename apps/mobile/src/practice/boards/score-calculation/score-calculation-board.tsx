import { useMemo } from "react";
import type { SanmaRuleId } from "@mahjong-scoring/core";
import { scoreCalculationGenerateOptions } from "@mahjong-scoring/features/practice/score-calculation/generate-options";
import type { ScoreCalculationQuestionResult } from "@mahjong-scoring/features/practice/score-calculation/types";

import {
  useRuleSettingsStore,
  useYakumanRules,
} from "../../../hooks/use-rule-settings-store";
import type { RecordingPracticeBoardProps } from "@mahjong-scoring/features/practice/board-props";
import { ScoreCalculationQuestionBoard } from "../../components/score-calculation-question-board";

/**
 * 点数即答の出題盤面（手牌の提示と点数の回答）
 *
 * web の `ScoreCalculationBoard` の移植。盤面の構図は満貫以上の点数計算と
 * 共通の {@link ScoreCalculationQuestionBoard}。出題条件は features の
 * {@link scoreCalculationGenerateOptions}。
 */
export function ScoreCalculationBoard({
  sanmaRule,
  ...props
}: RecordingPracticeBoardProps<ScoreCalculationQuestionResult> & {
  /** 三麻のルール。四麻は undefined */
  readonly sanmaRule: SanmaRuleId | undefined;
}) {
  const { isTraining = false } = props;
  const renfonpaiAs4Fu = useRuleSettingsStore((s) => s.renfonpaiAs4Fu);
  const kiriageMangan = useRuleSettingsStore((s) => s.kiriageMangan);
  const yakumanRules = useYakumanRules();
  const generateOptions = useMemo(
    () =>
      scoreCalculationGenerateOptions(
        { renfonpaiAs4Fu, kiriageMangan, yakumanRules },
        isTraining,
        sanmaRule,
      ),
    [renfonpaiAs4Fu, kiriageMangan, yakumanRules, isTraining, sanmaRule],
  );

  return (
    <ScoreCalculationQuestionBoard
      {...props}
      generateOptions={generateOptions}
      translationNamespace="scoreCalculationChallenge"
    />
  );
}
