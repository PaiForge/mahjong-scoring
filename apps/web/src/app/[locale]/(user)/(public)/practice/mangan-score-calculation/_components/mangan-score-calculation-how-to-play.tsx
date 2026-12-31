import { getTranslations } from "next-intl/server";
import { QuestionDisplay } from "../../agari-score/_components/question-display";
import type { ScoreQuestion } from "@mahjong-scoring/core";
import {
  MANGAN_SCORE_CALCULATION_DEMO_QUESTION,
  MANGAN_SCORE_CALCULATION_SANMA_DEMO_QUESTION,
} from "@mahjong-scoring/features/practice/mangan-score-calculation/demo-question";
import { TableModeContent } from "@/app/[locale]/(user)/_components/table-mode-content";
import { QuestionPrompt } from "../../_components/question-prompt";
import { YakuListDisplay } from "./yaku-list-display";

/**
 * 満貫以上の点数計算の「問題方式」ビジュアルデモ
 * 満貫以上の点数計算 遊び方デモ
 *
 * 実際の出題盤面（手牌・状況・役一覧の提示）を静的に再現し、出題形式を端的に示す。
 * 三麻のモードでは三麻の盤面を見せる。
 */
export async function ManganScoreCalculationHowToPlay() {
  const t = await getTranslations("manganScoreCalculationChallenge");

  return (
    <div className="space-y-4">
      <TableModeContent
        yonma={<DemoBoard question={MANGAN_SCORE_CALCULATION_DEMO_QUESTION} />}
        sanma={
          <DemoBoard question={MANGAN_SCORE_CALCULATION_SANMA_DEMO_QUESTION} />
        }
      />

      <QuestionPrompt>{t("questionPrompt")}</QuestionPrompt>
    </div>
  );
}

/** 盤面と、その役一覧 */
function DemoBoard({ question }: { readonly question: ScoreQuestion }) {
  return (
    <div className="space-y-4">
      <QuestionDisplay question={question} />
      {question.yakuDetails && (
        <YakuListDisplay yakuDetails={question.yakuDetails} />
      )}
    </div>
  );
}
