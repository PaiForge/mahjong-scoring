import { YakuPracticeContext } from "@mahjong-scoring/features/practice/use-yaku-practice";
import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useTranslations } from "use-intl";
import { isOya } from "@mahjong-scoring/core";
import { tenpaiArchiveRequestOf } from "@mahjong-scoring/features/practice/archive/archive-request";
import { cellAnswerFormatters } from "@mahjong-scoring/features/practice/tenpai-score/format-cell-answer";
import { showsAnswerTime } from "@mahjong-scoring/features/quota/gate";
import { useQuestionAnswerMode } from "@mahjong-scoring/features/practice/score/use-question-answer-mode";
import { TENPAI_SCORE_PRACTICE_HREF } from "@mahjong-scoring/features/routes";

import { BoardBleedProvider } from "../../../board/board-bleed";
import { SessionColumn, SessionPanes } from "../../../components/session-panes";
import { Screen } from "../../../components/screen";
import { EndlessNextButton } from "../endless-next-button";
import { useAllowDoubleYakuman } from "../../../hooks/use-rule-settings-store";
import { useTenpaiScoreSettingsStore } from "../../../hooks/use-score-settings-store";
import { ScoreCounter } from "../../components/score-counter";
import { AnswerTimeBadge } from "../../quota/answer-time-badge";
import { PracticeQuotaPaywall } from "../../quota/practice-quota-paywall";
import { PracticeQuotaRemaining } from "../../quota/practice-quota-remaining";
import { CorrectFlash } from "../correct-flash";
import {
  EndlessBoardPreparingScreen,
  EndlessBoardSkeleton,
} from "../endless-board-skeleton";
import { EndlessFooterActions } from "../endless-footer-actions";
import { GenerationFailedNotice } from "../generation-failed-notice";
import { AnswerSettings, useSavedAnswerMode } from "../answer-settings";
import { ProblemShareButton } from "../problem-share-button";
import { useEndlessBoardShell } from "../use-endless-board-shell";
import { readGeneratorOptions } from "../agari-score/practice-conditions";
import { CellsPhase } from "./cells-phase";
import { MachiPhase } from "./machi-phase";
import { TenpaiScoreOperationHelp } from "./tenpai-score-help";
import { TenpaiScoreResult } from "./tenpai-score-result";
import { TenpaiDisplay } from "./tenpai-display";
import { useTenpaiScoreStore } from "./use-tenpai-score-store";
import { HandPresentationNotice } from "../../components/hand-presentation-notice";
import { HandPresentationProvider } from "../../hand-presentation-provider";

/** 回答欄を出し分ける列（ツモ / ロン） */

/**
 * 聴牌形の点数計算の盤面（web の `TenpaiScoreBoard`）
 * 聴牌形練習ボード
 *
 * 1 問を「待ち牌を選ぶ → マスに点数を当てはめる → 答え合わせ」の 3 段階で
 * 解く。段階の状態はストア（{@link useTenpaiScoreStore}）が持ち、この
 * コンポーネントは段階ごとの画面を切り替えるだけ。
 *
 * 出題条件は開いたときの設定から組む（web はクエリから読む）。回数制限の
 * ゲート・ペイウォール・回答時間の計測は和了形の点数計算の盤面
 * （`AgariScoreBoard`）と同じ。web が要素を照らすツアーの代わりに、
 * 見出しの「?」からいまの段階の操作を 1 枚ずつ説明する。
 *
 * 答え方（役・翻数と符を問うか等の 4 値）は出題条件と分けて読む。出題条件と
 * 回答時間の計測は開いたときの設定で固定するが、答え方は設定ストアを購読し、
 * ヘッダーの切り替え（{@link AnswerSettings}）に追随する。切り替えは答え方だけの
 * 変更で出題ではないので、出題の関数（`start`・`generateNewQuestion`）にも回数制限の
 * ゲートにも答え方を渡さない — 切り替えても問題を作り直さず、成績を戻さず、
 * 無料枠を消費せず、回答時間の計測を止めない。マスの段階で切り替えたら、旧い
 * 答え方で当てはめたマスを新しい答え方で判定しないよう、当てはめたマスを全部消す
 * （`resetCellAnswers`）。答え合わせの段階では判定したときの答え方を保ち
 * （`useQuestionAnswerMode`）、切り替えは次の問題から効く。
 *
 * 関連問題（`relatedProblem`）でも答え方は保存した設定に従い、翻数と符を強制
 * しない（利用者は保存した設定ですぐ解きたい。盤面で強制すると、関連問題の後に
 * 続く通常の問題にも掛かる）。翻数・符の内訳は答え合わせの表に常に出るので、
 * 関連問題の意図（待ち・ツモロンで符が変わる等）は強制しなくても読める。
 */
function TenpaiScoreBoardInner({
  relatedProblem,
}: {
  readonly relatedProblem?: string;
}) {
  const t = useTranslations("tenpaiScore");
  const tScore = useTranslations("agariScore");
  // 出題条件と回答時間の計測は盤面を開いたときの設定で通す（1 問ごとに読み直さない）
  const [settings] = useState(() => useTenpaiScoreSettingsStore.getState());
  const allowDoubleYakuman = useAllowDoubleYakuman();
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
  // 答え方は購読して読み、解答中の切り替えに追随する（答え合わせ中は判定時の値を保つ）
  const saved = useSavedAnswerMode(useTenpaiScoreSettingsStore);
  const modeFlags = useQuestionAnswerMode(saved, phase === "result");
  // 出題条件をストアへ移し、成績と前回の問題を消す（最初の問題の前に 1 度）。
  // 待ちごとに役が変わる出題なので、役の絞り込みは持たない（web と同じ）。
  // 答え方を依存に入れない（切り替えで成績と問題を消さない）
  const start = useCallback(() => {
    const { allowedRanges, includeParent, includeChild, includeFuro } =
      readGeneratorOptions(
        settings,
        false,
        relatedProblem === undefined ? undefined : {},
      );
    const options = { allowedRanges, includeParent, includeChild, includeFuro };
    const store = useTenpaiScoreStore.getState();
    store.applyPracticeQuery(
      JSON.stringify({ options, relatedProblem }),
      options,
      relatedProblem,
    );
  }, [settings, relatedProblem]);
  const {
    scrollRef,
    scrollToTop,
    flashSignal,
    autoAdvanceOnCorrect,
    gate,
    handleBackToSetup,
    handleNext,
    handleReveal,
    celebrateAndAdvance,
  } = useEndlessBoardShell({
    menu: "tenpai-score",
    exitHref: TENPAI_SCORE_PRACTICE_HREF,
    exitToast: t("exitToast"),
    stats,
    generate: () => useTenpaiScoreStore.getState().generateNewQuestion(),
    start,
    revealAnswer,
  });

  const handleSubmitCells = () => {
    submitCells({ ...modeFlags, allowDoubleYakuman });
    if (
      autoAdvanceOnCorrect &&
      !useTenpaiScoreStore.getState().isRelatedQuestion &&
      useTenpaiScoreStore.getState().isAllCorrect
    ) {
      celebrateAndAdvance();
    }
  };

  if (generationFailed) {
    return (
      <GenerationFailedNotice
        related={isRelatedQuestion}
        translationNamespace="tenpaiScore"
        onBackToSetup={handleBackToSetup}
      />
    );
  }

  // 無料枠を使い切った。問題は生成していないので盤面ごと置き換える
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

  // 回答時間の計測（Pro の拡張機能）。設定のスイッチだけでなく、ゲートが
  // 返した特典にも含まれているときだけ出す。止めるのは答え合わせの段階
  const showAnswerTime = showsAnswerTime(settings.measureTime, gate);

  const renderBoard = () => {
    // 問題が届くまで（回数制限の返事待ち）は同じ位置に読み込み中の形を出す
    if (currentQuestion === undefined) {
      return <EndlessBoardSkeleton agariLabel={false} />;
    }

    const isOyaQuestion = isOya(currentQuestion.jikaze);
    const { formatAnswer, formatAnswerLines } = cellAnswerFormatters({
      t: tScore,
      noYakuLabel: t("cells.noYakuShort"),
      exactHan: modeFlags.exactHan,
      allowDoubleYakuman,
      isOya: isOyaQuestion,
    });

    return (
      // 裏ドラは待ちを答えるまで伏せる
      <SessionPanes
        gap={24}
        question={
          <TenpaiDisplay
            question={currentQuestion}
            showUraDora={phase !== "machi"}
          />
        }
      >
        {phase === "machi" && (
          <MachiPhase
            selectedMachi={selectedMachi}
            machiJudgement={machiJudgement}
            scrollToTop={scrollToTop}
            onToggle={toggleMachi}
            onSubmit={submitMachi}
            onProceed={proceedToCells}
          />
        )}

        {phase === "cells" && (
          <CellsPhase
            question={currentQuestion}
            cellAnswers={cellAnswers}
            selectedCells={selectedCells}
            questionSeq={questionSeq}
            draftSeq={draftSeq}
            modeFlags={modeFlags}
            isOya={isOyaQuestion}
            formatAnswer={formatAnswer}
            scrollToTop={scrollToTop}
            onToggleCell={toggleCell}
            onAssign={assignAnswer}
            onSubmit={handleSubmitCells}
          />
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
            />
          </YakuPracticeContext.Provider>
        )}
      </SessionPanes>
    );
  };

  return (
    <View style={styles.root}>
      <Screen
        ref={scrollRef}
        title={t("title")}
        back
        backIcon="close"
        onBack={handleBackToSetup}
        // 回答する項目の切り替えは常に出し、段階ごとにその画面にある要素の説明
        // （「?」）を並べる（答え合わせでは「?」の場所に共有を出す）。切り替えを先に置く:
        // ヘッダー右は登録順に並び、「?」と共有は問題ごとに外れて付け直されるので、
        // 後に置くと 2 問目から並びが入れ替わる
        titleAction={
          <>
            <AnswerSettings
              useSettingsStore={useTenpaiScoreSettingsStore}
              isLocked={phase === "result"}
              // マスの段階なら当てはめたマスを消して入力をやり直させる
              onChange={() => {
                if (phase === "cells") resetCellAnswers();
              }}
            />
            {phase !== "result" && (
              <TenpaiScoreOperationHelp
                phase={phase}
                requireHanFu={modeFlags.requireHanFu}
              />
            )}
            {phase === "result" && currentQuestion !== undefined && (
              <ProblemShareButton
                key={questionSeq}
                problem={() => tenpaiArchiveRequestOf(currentQuestion)}
              />
            )}
          </>
        }
        contentStyle={styles.content}
        // 答え合わせの「次の問題へ」は下端の帯に固定する（結果は長く、末尾まで送らずに進める）
        footer={
          phase === "result" && currentQuestion !== undefined ? (
            <EndlessNextButton onPress={handleNext} />
          ) : undefined
        }
      >
        <BoardBleedProvider flushTop>{renderBoard()}</BoardBleedProvider>

        {/* 盤面に続く本文は、手牌と解答欄を横に並べたときも本文の列に収める
            （間隔は本文の `gap` と同じ） */}
        <SessionColumn gap={styles.content.gap}>
          {/* 無料枠の残りと回答時間。どちらも無いときは何も描かない。リンクは
            待ち牌を選ぶ段階（1 問の最初）だけ */}
          {(gate?.kind === "open" || showAnswerTime) && (
            <View style={styles.quota}>
              {showAnswerTime && (
                <AnswerTimeBadge
                  key={questionSeq}
                  running={phase !== "result"}
                />
              )}
              <PracticeQuotaRemaining
                remaining={gate?.kind === "open" ? gate.remaining : undefined}
                showPlanLink={phase === "machi" && !machiJudgement}
              />
            </View>
          )}

          <HandPresentationNotice />

          <ScoreCounter
            correct={stats.correct}
            incorrect={stats.total - stats.correct}
          />

          <EndlessFooterActions
            onReveal={handleReveal}
            answered={phase === "result"}
            revealDisabled={currentQuestion === undefined}
            onExit={handleBackToSetup}
          />
        </SessionColumn>
      </Screen>
      <CorrectFlash signal={flashSignal} label={t("board.correct")} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    gap: 32,
  },
  quota: {
    gap: 4,
  },
});

/** 手牌の見せ方が決まるまでの画面（見出し・閉じる・読み込み中の形） */
function TenpaiScoreBoardPreparing() {
  const t = useTranslations("tenpaiScore");
  return <EndlessBoardPreparingScreen title={t("title")} agariLabel={false} />;
}

/**
 * 手牌の見せ方を決めてから盤面を始める（無限訓練）
 *
 * 決まるまで盤面をマウントしない。出題の開始（出題条件の適用・回数制限の
 * ゲート）は盤面の effect のまま、決まった後に盤面がマウントされたときに走る。
 * スタックに残った画面へ戻るだけなら盤面も Provider もマウントされたままで、
 * 初期化も見せ方の判定もやり直さない。
 */
export function TenpaiScoreBoard({
  relatedProblem,
}: {
  readonly relatedProblem?: string;
}) {
  return (
    <HandPresentationProvider fallback={<TenpaiScoreBoardPreparing />}>
      <TenpaiScoreBoardInner relatedProblem={relatedProblem} />
    </HandPresentationProvider>
  );
}
