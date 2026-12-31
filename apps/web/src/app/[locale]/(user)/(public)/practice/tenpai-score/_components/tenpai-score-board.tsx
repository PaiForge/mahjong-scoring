"use client";

import { YakuPracticeContext } from "@mahjong-scoring/features/practice/use-yaku-practice";
import { YakuPracticeHost } from "../../agari-score/_components/yaku-practice-sheet";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useLocalizedRouter } from "../../_hooks/use-localized-router";
import { useTranslations } from "next-intl";
import { toast } from "react-hot-toast";
import { isOya, type TenpaiScoreGeneratorOptions } from "@mahjong-scoring/core";
import { toastOnArrival } from "@/app/_components/_lib/toast-on-arrival";
import { useAllowDoubleYakuman } from "@/app/_hooks/use-rule-settings-store";
import { useAutoAdvanceOnCorrect } from "@/app/_hooks/use-training-settings-store";
import { ContentContainer } from "@/app/[locale]/(user)/_components/content-container";
import { PageTitle } from "@/app/[locale]/(user)/_components/page-title";
import { useIsClient } from "../../../../../../_hooks/use-is-client";
import { useScrollToElement } from "../../_hooks/use-scroll-to-element";
import {
  PRACTICE_SCROLL_ANCHOR_ID,
  scrollToPracticeAnchor,
} from "../../_lib/scroll-anchor";
import { ScoreCounter } from "../../_components/score-counter";
import { AnswerTimeBadge } from "../../_components/answer-time-badge";
import { PracticeQuotaPaywall } from "../../_components/practice-quota-paywall";
import { PracticeQuotaRemaining } from "../../_components/practice-quota-remaining";
import {
  type PinnedProblem,
  type ScoreBoardQuestionSource,
  useScoreBoardQuestion,
} from "../../_hooks/use-score-board-question";
import { showsAnswerTime } from "@mahjong-scoring/features/quota/gate";
import {
  PracticeFooterAction,
  PracticeFooterActions,
} from "../../_components/practice-footer-actions";
import {
  parseGeneratorOptionsFromParams,
  parseMeasureTimeFromParams,
} from "../../agari-score/_lib/parse-practice-params";
import { GenerationFailedNotice } from "../../agari-score/_components/generation-failed-notice";
import { TENPAI_SCORE_PRACTICE_HREF } from "@mahjong-scoring/features/routes";
import { tenpaiArchiveRequestOf } from "@mahjong-scoring/features/practice/archive/archive-request";
import { ProblemReportButton } from "../../_components/problem-report-button";
import { ProblemShareButton } from "../../_components/problem-share-button";
import { AnswerSettingsButton } from "../../_components/answer-settings-button";
import { useTenpaiScoreStore } from "../_hooks/use-tenpai-score-store";
import { useTenpaiScoreSettingsStore } from "../_hooks/use-tenpai-score-settings-store";
import { useQuestionAnswerMode } from "@mahjong-scoring/features/practice/score/use-question-answer-mode";
import { cellAnswerFormatters } from "@mahjong-scoring/features/practice/tenpai-score/format-cell-answer";
import { TENPAI_SCORE_TOUR_ID } from "../_lib/tour-ids";
import { TenpaiScoreBoardSkeleton } from "./tenpai-score-board-skeleton";
import { HandPresentationNotice } from "../../_components/hand-presentation-notice";
import { HandPresentationProvider } from "../../_components/hand-presentation-provider";
import { TenpaiCellsPhase } from "./tenpai-cells-phase";
import { TenpaiMachiPhase } from "./tenpai-machi-phase";
import { TenpaiScoreResult } from "./tenpai-score-result";
import { TenpaiDisplay } from "./tenpai-display";

/** この盤面の出題（{@link useScoreBoardQuestion}） */
const QUESTION_SOURCE: ScoreBoardQuestionSource<
  Partial<TenpaiScoreGeneratorOptions>
> = {
  menu: "tenpai-score",
  store: useTenpaiScoreStore,
  // クエリの出題条件のうち、聴牌形の出題に使うものだけを取り出す
  optionsOf: (params) => {
    const { allowedRanges, includeParent, includeChild, includeFuro } =
      parseGeneratorOptionsFromParams(params);
    return { allowedRanges, includeParent, includeChild, includeFuro };
  },
};

/** {@link TenpaiScoreBoard} の props */
interface TenpaiScoreBoardProps {
  /** URL が指す 1 問（問題ページ用）。渡さなければ play の盤面になる */
  readonly pinnedProblem?: PinnedProblem;
}

function TenpaiScoreBoardInner({ pinnedProblem }: TenpaiScoreBoardProps) {
  const t = useTranslations("tenpaiScore");
  const tScore = useTranslations("agariScore");
  const tt = useTranslations("training");
  const router = useLocalizedRouter();
  const searchParams = useSearchParams();
  const {
    currentQuestion,
    phase,
    generationFailed,
    isRelatedQuestion,
    questionSeq,
    draftSeq,
    selectedMachi,
    machiJudgement,
    selectedCells,
    cellAnswers,
    cellResults,
    stats,
    toggleMachi,
    submitMachi,
    proceedToCells,
    toggleCell,
    assignAnswer,
    submitCells,
    revealAnswer,
    resetCellAnswers,
  } = useTenpaiScoreStore();

  const isClient = useIsClient();
  const allowDoubleYakuman = useAllowDoubleYakuman();

  // 問題ができるのを待たずに送る（理由は agari-score-board と同じ）
  useScrollToElement(PRACTICE_SCROLL_ANCHOR_ID);
  const { requestQuestion, gate, isChecking } = useScoreBoardQuestion(
    QUESTION_SOURCE,
    { isClient, searchParams, pinnedProblem },
  );

  // 答え方は出題条件と分けて、保存した設定ストアから読む（理由は
  // agari-score-board と同じ。切り替えは出題ではないので、問題・成績・無料枠・
  // 回答時間の計測に触れない）。マウント前は既定値（すべてオフ）で描く
  const savedRequireYaku = useTenpaiScoreSettingsStore((s) => s.requireYaku);
  const savedRequireHanFu = useTenpaiScoreSettingsStore((s) => s.requireHanFu);
  const savedExactHan = useTenpaiScoreSettingsStore((s) => s.exactHan);
  const savedRequireFuForMangan = useTenpaiScoreSettingsStore(
    (s) => s.requireFuForMangan,
  );
  // 答え合わせ中は判定したときの答え方を保ち、切り替えは次の問題から効く
  const modeFlags = useQuestionAnswerMode(
    {
      requireYaku: isClient && savedRequireYaku,
      requireHanFu: isClient && savedRequireHanFu,
      exactHan: isClient && savedExactHan,
      requireFuForMangan: isClient && savedRequireFuForMangan,
    },
    phase === "result",
  );
  const measureTime = parseMeasureTimeFromParams(
    new URLSearchParams(searchParams.toString()),
  );
  const autoAdvanceOnCorrect = useAutoAdvanceOnCorrect();
  const showAnswerTime = showsAnswerTime(measureTime, gate);

  const handleBackToSetup = () => {
    toastOnArrival(TENPAI_SCORE_PRACTICE_HREF, t("exitToast"));
    router.push(TENPAI_SCORE_PRACTICE_HREF);
  };

  const handleNext = () => {
    // 固定の問題では同じ練習の play へ移る（URL は常にその 1 問を指す）
    if (pinnedProblem !== undefined) {
      router.push(`${TENPAI_SCORE_PRACTICE_HREF}/play`);
      return;
    }
    if (isChecking) return;
    scrollToPracticeAnchor();
    void requestQuestion();
  };

  const handleReveal = () => {
    scrollToPracticeAnchor();
    revealAnswer();
  };

  const handleSubmitCells = () => {
    submitCells({ ...modeFlags, allowDoubleYakuman });
    if (
      autoAdvanceOnCorrect &&
      !useTenpaiScoreStore.getState().isRelatedQuestion &&
      useTenpaiScoreStore.getState().isAllCorrect
    ) {
      toast.success(t("board.correct"), { duration: 1500 });
      void requestQuestion();
    }
  };

  if (isClient && generationFailed) {
    return (
      <GenerationFailedNotice
        related={isRelatedQuestion}
        translationNamespace="tenpaiScore"
        onBackToSetup={handleBackToSetup}
      />
    );
  }

  if (gate?.kind === "blocked") {
    return (
      <PracticeQuotaPaywall
        menu="tenpai-score"
        title={t("title")}
        limit={gate.limit}
        signedIn={gate.signedIn}
        onBackToSetup={handleBackToSetup}
      />
    );
  }

  if (!isClient || !currentQuestion) {
    return <TenpaiScoreBoardSkeleton />;
  }

  const isOyaQuestion = isOya(currentQuestion.jikaze);
  const { formatAnswer, formatAnswerLines } = cellAnswerFormatters({
    t: tScore,
    noYakuLabel: t("cells.noYakuShort"),
    exactHan: modeFlags.exactHan,
    allowDoubleYakuman,
    isOya: isOyaQuestion,
  });
  const isAnswering = phase !== "result";

  return (
    <YakuPracticeHost>
      <ContentContainer id={PRACTICE_SCROLL_ANCHOR_ID} fillViewport>
        {/* 見出しの右に回答する項目の切り替えを常に置く。マスの段階で切り替えると
          当てはめたマスを全部消す（旧い答え方で当てはめたマスを新しい答え方で
          判定すると不当に不正解になる）。待ちを選ぶ段階は消すものが無く、
          答え合わせ中は次の問題から効く */}
        <PageTitle
          action={
            <AnswerSettingsButton
              settingsStore={useTenpaiScoreSettingsStore}
              isLocked={phase === "result"}
              onChange={() => {
                if (phase === "cells") resetCellAnswers();
              }}
              tourId={TENPAI_SCORE_TOUR_ID.answerSettings}
            />
          }
        >
          {t("title")}
        </PageTitle>
        <HandPresentationNotice />

        {/* モバイル幅だけ、右下に浮く「問題を報告」のボタン（44px）の高さぶんを下に足し、
          「終了する」がボタンの下に隠れないようにする */}
        <div className="space-y-4 pb-11 sm:space-y-6 md:space-y-8 md:pb-0">
          {/* 裏ドラは待ちを答えるまで伏せる。
            聴牌形の説明は待ちを読む最初の段階だけに出す。あとの段階で
            同じ説明を繰り返すと冗長なので、対象の印を外してツアーに飛ばさせる */}
          <TenpaiDisplay
            question={currentQuestion}
            showUraDora={phase !== "machi"}
            mobileFrame="fullBleedFlushTop"
            tourId={phase === "machi" ? TENPAI_SCORE_TOUR_ID.board : undefined}
          />

          {phase === "machi" && (
            <TenpaiMachiPhase
              selectedMachi={selectedMachi}
              machiJudgement={machiJudgement}
              requireHanFu={modeFlags.requireHanFu}
              onToggle={toggleMachi}
              onSubmit={submitMachi}
              onProceed={proceedToCells}
            />
          )}

          {phase === "cells" && (
            <TenpaiCellsPhase
              question={currentQuestion}
              cellAnswers={cellAnswers}
              selectedCells={selectedCells}
              questionSeq={questionSeq}
              draftSeq={draftSeq}
              modeFlags={modeFlags}
              isOya={isOyaQuestion}
              formatAnswer={formatAnswer}
              onToggleCell={toggleCell}
              onAssign={assignAnswer}
              onSubmit={handleSubmitCells}
            />
          )}

          {phase === "result" && (
            <div className="flex justify-end">
              <ProblemShareButton
                key={questionSeq}
                problem={() => tenpaiArchiveRequestOf(currentQuestion)}
                publicId={pinnedProblem?.publicId}
              />
            </div>
          )}

          {phase === "result" && (
            <YakuPracticeContext.Provider value={{ mode: modeFlags }}>
              <TenpaiScoreResult
                key={questionSeq}
                question={currentQuestion}
                selectedMachi={selectedMachi}
                machiJudgement={machiJudgement}
                cellAnswers={cellAnswers}
                cellResults={cellResults}
                formatAnswerLines={formatAnswerLines}
                {...modeFlags}
                onNext={handleNext}
              />
            </YakuPracticeContext.Provider>
          )}

          {(gate?.kind === "open" || showAnswerTime) && (
            <div className="space-y-1">
              {showAnswerTime && (
                <AnswerTimeBadge key={questionSeq} running={isAnswering} />
              )}
              <PracticeQuotaRemaining
                remaining={gate?.kind === "open" ? gate.remaining : undefined}
                showPlanLink={phase === "machi" && !machiJudgement}
              />
            </div>
          )}

          <ScoreCounter
            correct={stats.correct}
            incorrect={stats.total - stats.correct}
            correctLabel={t("board.correctLabel")}
            incorrectLabel={t("board.incorrectLabel")}
          />

          <PracticeFooterActions>
            <PracticeFooterAction
              onClick={handleReveal}
              disabled={!isAnswering}
            >
              {tt("revealButton")}
            </PracticeFooterAction>
            <PracticeFooterAction onClick={handleBackToSetup}>
              {tt("exitButton")}
            </PracticeFooterAction>
          </PracticeFooterActions>
        </div>
        {phase === "result" && (
          <ProblemReportButton
            problem={() => tenpaiArchiveRequestOf(currentQuestion)}
            context="tenpai-score"
          />
        )}
      </ContentContainer>
    </YakuPracticeHost>
  );
}

/**
 * 聴牌形の点数計算のメインボード
 * 聴牌形練習ボード
 *
 * 1 問を「待ち牌を選ぶ → マスに点数を当てはめる → 答え合わせ」の 3 段階で
 * 解く。段階の状態はストア（{@link useTenpaiScoreStore}）が持ち、この
 * コンポーネントは段階ごとの画面を切り替えるだけ。
 *
 * play（クエリの出題条件で出題し続ける）と、問題ページ（`pinnedProblem` の
 * 1 問だけを解く）が使う。
 */
export function TenpaiScoreBoard({ pinnedProblem }: TenpaiScoreBoardProps) {
  return (
    <Suspense fallback={<TenpaiScoreBoardSkeleton />}>
      {/* 手牌の見せ方が決まるまで盤面をマウントしない。出題の開始・再開の
          判定（クエリの適用・回数制限のゲート）は盤面の effect のまま */}
      <HandPresentationProvider fallback={<TenpaiScoreBoardSkeleton />}>
        <TenpaiScoreBoardInner pinnedProblem={pinnedProblem} />
      </HandPresentationProvider>
    </Suspense>
  );
}
