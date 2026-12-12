import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useTranslations } from "use-intl";
import { isOya, type UserAnswer } from "@mahjong-scoring/core";
import { showsAnswerTime } from "@mahjong-scoring/features/quota/gate";
import type { ScorePracticePick } from "@mahjong-scoring/features/practice/score/lesson-practices";
import { AGARI_SCORE_PRACTICE_HREF } from "@mahjong-scoring/features/routes";

import { BoardBleedProvider } from "../../../board/board-bleed";
import { TehaiMentsuBreakdown } from "../../../board/tehai-mentsu-breakdown";
import { AgariTehaiPatternNotes } from "../../../board/tehai-pattern-notes";
import { Screen } from "../../../components/screen";
import { useAgariScoreSettingsStore } from "../../../hooks/use-score-settings-store";
import { QuestionDisplay } from "../../components/question-display";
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
import { EndlessNextButton } from "../endless-next-button";
import { GenerationFailedNotice } from "../generation-failed-notice";
import { useEndlessBoardShell } from "../use-endless-board-shell";
import { readGeneratorOptions, readModeFlags } from "./practice-conditions";
import { ResultDisplay } from "./result-display";
import { AgariScoreOperationHelp } from "./agari-score-help";
import { ScorePracticeAnswerForm } from "./score-practice-answer-form";
import { useAgariScoreStore } from "./use-agari-score-store";
import { HandPresentationNotice } from "../../components/hand-presentation-notice";
import { HandPresentationProvider } from "../../hand-presentation-provider";

/**
 * 和了形の点数計算の盤面（web の `AgariScoreBoard`）
 * 練習ボード
 *
 * 時計もミス上限も無く、手牌を見て役・翻・符・点数を答え、答え合わせを
 * 読んで次へ進むことを繰り返す。並びは web と同じ: 見出し → 盤面 →
 * 回答欄（回答後は面子分解・結果表）→ 正誤カウンタ → わからない / 終了する。
 * web と違い、答え合わせの「次の問題へ」は画面の下端の帯に固定し、答え合わせ
 * では押せない「わからない」を出さない。
 *
 * 出題条件は開いたときの設定から組む（web はクエリから読む）。レッスンの
 * 「関連する練習」から開いたときは章の絞り込み（`pick`）で出題する。問題は
 * 回数制限のゲート（{@link usePracticeQuota}）の許可を待ってから作り、
 * 無料枠を使い切ったら盤面の代わりにペイウォールを出す（iOS で販売中の
 * ときだけ。Android と販売していない間は無制限）。回答時間の計測（Pro）は
 * 設定のスイッチと、ゲートが返した特典の両方があるときだけ出す（web と同じ
 * 二重の判定）。正解で自動で次へ進むときの知らせはトーストの代わりに
 * {@link CorrectFlash} で出す。
 */
function AgariScoreBoardInner({
  pick,
  relatedProblem,
}: {
  readonly pick: ScorePracticePick | undefined;
  readonly relatedProblem?: string;
}) {
  const t = useTranslations("agariScore");
  // 盤面を開いたときの設定で通す（途中で変わる経路は無いが、出題条件と
  // 判定モードを 1 問ごとに読み直さない）
  const [settings] = useState(() => useAgariScoreSettingsStore.getState());
  const mode = readModeFlags(
    relatedProblem === undefined
      ? settings
      : {
          ...settings,
          requireHanFu: true,
          exactHan: true,
          requireFuForMangan: true,
        },
  );
  const { requireYaku, requireHanFu, exactHan, requireFuForMangan } = mode;
  const {
    currentQuestion,
    userAnswer,
    judgementResult,
    isAnswered,
    generationFailed,
    isRelatedQuestion,
    questionSeq,
    stats,
    submitAnswer,
    revealAnswer,
  } = useAgariScoreStore();
  // 出題条件をストアへ移し、成績と前回の問題を消す（最初の問題の前に 1 度）
  const start = useCallback(() => {
    const options = readGeneratorOptions(
      settings,
      true,
      relatedProblem === undefined ? pick : {},
    );
    const store = useAgariScoreStore.getState();
    store.applyPracticeQuery(
      JSON.stringify({ options, relatedProblem }),
      options,
      relatedProblem,
    );
  }, [settings, pick, relatedProblem]);
  const {
    scrollRef,
    scrollToTop,
    flashSignal,
    autoAdvanceOnCorrect,
    isChecking,
    gate,
    handleBackToSetup,
    handleNext,
    handleReveal,
    celebrateAndAdvance,
  } = useEndlessBoardShell({
    menu: "agari-score",
    exitHref: AGARI_SCORE_PRACTICE_HREF,
    exitToast: t("exitToast"),
    stats,
    generate: () => useAgariScoreStore.getState().generateNewQuestion(),
    start,
    revealAnswer,
  });

  const handleSubmit = (answer: UserAnswer) => {
    scrollToTop();
    submitAnswer(answer, mode);
    if (
      autoAdvanceOnCorrect &&
      !useAgariScoreStore.getState().isRelatedQuestion &&
      useAgariScoreStore.getState().judgementResult?.isCorrect
    ) {
      celebrateAndAdvance();
    }
  };

  if (generationFailed) {
    return (
      <GenerationFailedNotice
        related={isRelatedQuestion}
        translationNamespace="agariScore"
        onBackToSetup={handleBackToSetup}
      />
    );
  }

  // 無料枠を使い切った。問題は生成していないので盤面ごと置き換える
  if (gate?.kind === "blocked") {
    return (
      <PracticeQuotaPaywall
        menu="agari-score"
        title={t("title")}
        limit={gate.limit}
        signedIn={gate.signedIn}
        onBackToSetup={handleBackToSetup}
      />
    );
  }

  // 回答時間の計測（Pro の拡張機能）。設定のスイッチだけでなく、ゲートが
  // 返した特典にも含まれているときだけ出す
  const showAnswerTime = showsAnswerTime(settings.measureTime, gate);

  return (
    <View style={styles.root}>
      <Screen
        ref={scrollRef}
        title={t("title")}
        back
        backIcon="close"
        onBack={handleBackToSetup}
        // 回答中だけ、回答欄の各項目の説明を開ける（答え合わせでは出さない。web と同じ）
        titleAction={
          isAnswered ? undefined : (
            <AgariScoreOperationHelp
              requireYaku={requireYaku}
              requireHanFu={requireHanFu}
              exactHan={exactHan}
              requireFuForMangan={requireFuForMangan}
            />
          )
        }
        contentStyle={styles.content}
        // 答え合わせの「次の問題へ」は下端の帯に固定する（内訳まで読んだ後に、
        // 末尾まで送らずに進める）。回答中の帯は回答欄の「回答する」が出す
        // （`submitInFooter`。点数だけを問う設定は選べば送られるので帯を出さない）。
        // 「わからない / 終了する」は頻繁に押すものではないので本文の末尾に置く
        footer={
          isAnswered && currentQuestion !== undefined ? (
            <EndlessNextButton onPress={handleNext} disabled={isChecking} />
          ) : undefined
        }
      >
        {/* 問題が届くまで（回数制限の返事待ち）は同じ位置に読み込み中の形を出す */}
        {currentQuestion === undefined ? (
          <EndlessBoardSkeleton agariLabel />
        ) : (
          <BoardBleedProvider flushTop>
            <View style={styles.board}>
              <QuestionDisplay question={currentQuestion} />

              {isAnswered ? (
                // 面子分解は回答中のヒントと同じ位置（答え合わせでは候補の切り替えも出す）
                <View style={styles.answered}>
                  <View style={styles.result}>
                    <TehaiMentsuBreakdown
                      tehai={currentQuestion.tehai}
                      context={currentQuestion}
                    />
                    <ResultDisplay
                      question={currentQuestion}
                      userAnswer={userAnswer}
                      result={judgementResult}
                      requireYaku={requireYaku}
                      requireHanFu={requireHanFu}
                      exactHan={exactHan}
                      requireFuForMangan={requireFuForMangan}
                      // 間違えやすい形に当たる問題だけ、答え合わせの一覧の末尾に閉じた
                      // 入口を添える（web と同じ）
                      notes={
                        <AgariTehaiPatternNotes
                          question={currentQuestion}
                          placement="divided"
                        />
                      }
                    />
                  </View>
                </View>
              ) : (
                <View style={styles.answering}>
                  {/* 回答中のヒント。答え合わせと同じ位置に置き、回答の前後で
                      入口を動かさない（web と同じ） */}
                  <TehaiMentsuBreakdown
                    tehai={currentQuestion.tehai}
                    context={currentQuestion}
                    hint
                  />
                  <ScorePracticeAnswerForm
                    key={questionSeq}
                    onSubmit={handleSubmit}
                    isTsumo={currentQuestion.isTsumo}
                    isOya={isOya(currentQuestion.jikaze)}
                    requireYaku={requireYaku}
                    requireHanFu={requireHanFu}
                    exactHan={exactHan}
                    requireFuForMangan={requireFuForMangan}
                    autoSubmit
                    submitInFooter
                  />
                </View>
              )}
            </View>
          </BoardBleedProvider>
        )}

        {/* 無料枠の残りと回答時間。どちらも無いときは何も描かない */}
        {(gate?.kind === "open" || showAnswerTime) && (
          <View style={styles.quota}>
            {showAnswerTime && (
              <AnswerTimeBadge key={questionSeq} running={!isAnswered} />
            )}
            <PracticeQuotaRemaining
              remaining={gate?.kind === "open" ? gate.remaining : undefined}
              showPlanLink={!isAnswered}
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
          answered={isAnswered}
          revealDisabled={currentQuestion === undefined}
          onExit={handleBackToSetup}
        />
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
  board: {
    gap: 24,
  },
  answered: {
    gap: 24,
  },
  result: {
    gap: 16,
  },
  answering: {
    gap: 16,
  },
  quota: {
    gap: 4,
  },
});

/** 手牌の見せ方が決まるまでの画面（見出し・閉じる・読み込み中の形） */
function AgariScoreBoardPreparing() {
  const t = useTranslations("agariScore");
  return <EndlessBoardPreparingScreen title={t("title")} agariLabel />;
}

/**
 * 手牌の見せ方を決めてから盤面を始める（無限訓練）
 *
 * 決まるまで盤面をマウントしない。出題の開始（出題条件の適用・回数制限の
 * ゲート）は盤面の effect のまま、決まった後に盤面がマウントされたときに走る。
 * スタックに残った画面へ戻るだけなら盤面も Provider もマウントされたままで、
 * 初期化も見せ方の判定もやり直さない。
 */
export function AgariScoreBoard({
  pick,
  relatedProblem,
}: {
  /** 章の絞り込み（レッスンの「関連する練習」から開いたとき）。無ければ設定どおり */
  readonly pick?: ScorePracticePick;
  readonly relatedProblem?: string;
}) {
  return (
    <HandPresentationProvider fallback={<AgariScoreBoardPreparing />}>
      <AgariScoreBoardInner pick={pick} relatedProblem={relatedProblem} />
    </HandPresentationProvider>
  );
}
