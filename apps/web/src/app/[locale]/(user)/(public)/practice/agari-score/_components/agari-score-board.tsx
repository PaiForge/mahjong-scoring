"use client";

import { AgariQuestionPanel } from "./agari-question-panel";
import { YakuPracticeContext } from "@mahjong-scoring/features/practice/use-yaku-practice";
import { YakuPracticeHost } from "./yaku-practice-sheet";
import { useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { useLocalizedRouter } from "../../_hooks/use-localized-router";
import { Suspense } from "react";

import { toast } from "react-hot-toast";
import { useTranslations } from "next-intl";
import { toastOnArrival } from "@/app/_components/_lib/toast-on-arrival";
import { Button } from "@/app/[locale]/(user)/_components/button";
import { ContentContainer } from "@/app/[locale]/(user)/_components/content-container";
import { PageTitle } from "@/app/[locale]/(user)/_components/page-title";
import { useAgariScoreStore } from "../_hooks/use-agari-score-store";
import type { UserAnswer } from "@mahjong-scoring/core";
import { useIsClient } from "../../../../../../_hooks/use-is-client";
import { useAutoAdvanceOnCorrect } from "@/app/_hooks/use-training-settings-store";
import { useScrollToElement } from "../../_hooks/use-scroll-to-element";
import {
  PRACTICE_SCROLL_ANCHOR_ID,
  scrollToPracticeAnchor,
} from "../../_lib/scroll-anchor";
import {
  parseGeneratorOptionsFromParams,
  parseMeasureTimeFromParams,
} from "../_lib/parse-practice-params";
import { useAgariScoreSettingsStore } from "../_hooks/use-agari-score-settings-store";

import { AgariScoreBoardSkeleton } from "./agari-score-board-skeleton";
import { HandPresentationNotice } from "../../_components/hand-presentation-notice";
import { HandPresentationProvider } from "../../_components/hand-presentation-provider";
import { GenerationFailedNotice } from "./generation-failed-notice";

import { ScoreCounter } from "../../_components/score-counter";
import { AgariScoreSpotlightTour } from "./agari-score-spotlight-tour";
import { AGARI_SCORE_TOUR_ID } from "../_lib/tour-ids";
import {
  PracticeFooterAction,
  PracticeFooterActions,
} from "../../_components/practice-footer-actions";
import { AnswerTimeBadge } from "../../_components/answer-time-badge";
import { PracticeQuotaPaywall } from "../../_components/practice-quota-paywall";
import { PracticeQuotaRemaining } from "../../_components/practice-quota-remaining";
import {
  type PinnedProblem,
  type ScoreBoardQuestionSource,
  useScoreBoardQuestion,
} from "../../_hooks/use-score-board-question";
import type { ScoreGeneratorOptions } from "@mahjong-scoring/features/practice/score/generator-options";
import {
  TABLE_PARAM,
  tableTokenOf,
} from "@mahjong-scoring/features/practice/score/table-param";
import { showsAnswerTime } from "@mahjong-scoring/features/quota/gate";

import { AGARI_SCORE_PRACTICE_HREF } from "@mahjong-scoring/features/routes";
import { agariArchiveRequestOf } from "@mahjong-scoring/features/practice/archive/archive-request";

import { useQuestionAnswerMode } from "@mahjong-scoring/features/practice/score/use-question-answer-mode";
import { ProblemReportButton } from "../../_components/problem-report-button";
import { ProblemShareButton } from "../../_components/problem-share-button";
import { AnswerSettingsButton } from "../../_components/answer-settings-button";

/** この盤面の出題（{@link useScoreBoardQuestion}）。三麻の条件も読む */
const QUESTION_SOURCE: ScoreBoardQuestionSource<ScoreGeneratorOptions> = {
  menu: "agari-score",
  store: useAgariScoreStore,
  optionsOf: (params) =>
    parseGeneratorOptionsFromParams(params, { readsTable: true }),
};

/** {@link AgariScoreBoard} の props */
interface AgariScoreBoardProps {
  /** URL が指す 1 問（問題ページ用）。渡さなければ play の盤面になる */
  readonly pinnedProblem?: PinnedProblem;
}

function AgariScoreBoardInner({ pinnedProblem }: AgariScoreBoardProps) {
  const t = useTranslations("agariScore");
  const tt = useTranslations("training");
  const router = useLocalizedRouter();
  const searchParams = useSearchParams();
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

  const isClient = useIsClient();

  // 練習開始直後、グローバルヘッダ分のオフセットを解消して問題を画面上部へ
  // 表示する。問題ができるのを待たない — スケルトン・無料枠の案内・生成失敗の
  // 表示もスクロール先の id を本体と同じ位置に持つので、最初に描く画面から
  // 送っておけば、問題に差し替わるときに跳ねない
  useScrollToElement(PRACTICE_SCROLL_ANCHOR_ID);

  const { requestQuestion, gate, isChecking } = useScoreBoardQuestion(
    QUESTION_SOURCE,
    { isClient, searchParams, pinnedProblem },
  );

  // 答え方（役・翻数と符・その細目）は出題条件と分けて、保存した設定ストアから
  // 読む。出題条件の適用（useScoreBoardQuestion）に渡さないのが要点 — 答え方の
  // 切り替えは出題ではないので、問題を作り直さず、成績を戻さず、無料枠を消費
  // せず、回答時間の計測も止めない。答え方は回答欄と採点だけに効く。
  // マウント前（SSR とハイドレーション）は既定値（すべてオフ）で描く。
  // 保存値は localStorage から同期で載るが、サーバーの HTML と食い違わせないため
  const savedRequireYaku = useAgariScoreSettingsStore((s) => s.requireYaku);
  const savedRequireHanFu = useAgariScoreSettingsStore((s) => s.requireHanFu);
  const savedExactHan = useAgariScoreSettingsStore((s) => s.exactHan);
  const savedRequireFuForMangan = useAgariScoreSettingsStore(
    (s) => s.requireFuForMangan,
  );
  // 答え合わせ中は判定したときの答え方を保ち、切り替えは次の問題から効く
  const mode = useQuestionAnswerMode(
    {
      requireYaku: isClient && savedRequireYaku,
      requireHanFu: isClient && savedRequireHanFu,
      exactHan: isClient && savedExactHan,
      requireFuForMangan: isClient && savedRequireFuForMangan,
    },
    isAnswered,
  );
  const { requireHanFu, exactHan, requireFuForMangan } = mode;
  const measureTime = parseMeasureTimeFromParams(
    new URLSearchParams(searchParams.toString()),
  );
  const autoAdvanceOnCorrect = useAutoAdvanceOnCorrect();

  // 回答時間の計測（Pro の拡張機能）。設定のフラグだけでなく、サーバーが
  // 返した特典にも含まれているときだけ出す
  const showAnswerTime = showsAnswerTime(measureTime, gate);

  const handleBackToSetup = useCallback(() => {
    // 他の練習（challenge-shell / training-shell）の「終了」と同じく、
    // 離脱したことをトーストで知らせてから設定画面へ戻す。トーストは
    // 設定画面に着いてから出す（ここで出すと表示時間が遷移の裏で減り、
    // 視線も切り替わる本文側にあるため見落とされる）。
    // 文言はこの練習のもの — チャレンジでもトレーニングでもないため
    // 出題条件を選ぶ設定画面へ戻る
    toastOnArrival(AGARI_SCORE_PRACTICE_HREF, t("exitToast"));
    router.push(AGARI_SCORE_PRACTICE_HREF);
  }, [router, t]);

  // 回答・開示・次へ進むのボタンはいずれも縦に長い盤面の下端にあり、押した位置の
  // ままだと手牌も結果表示も画面外に残る。他の練習（セッションフック）と同じく、
  // 表示が切り替わる操作のたびに練習の先頭へ戻す。
  //
  // 確認中（サーバーの返事待ち）は何もしない。ボタンの disabled と二重だが、
  // ゲート（`gates.request`）は重なった要求を弾かず、返事を捨てるだけなので、
  // 要求が重なるとログイン済みの無料枠が 1 回の操作で 2 回減る。他の 3 盤面
  // （聴牌形・アプリの両方）と同じく処理側でも止める
  //
  // 固定の問題では同じ練習の play へ移る（URL は常にその 1 問を指す）。三麻の問題からは
  // 三麻の play へ — 形式は URL で決まるので、付けないと次から四麻になる
  const isPinned = pinnedProblem !== undefined;
  const pinnedSanmaRule = isPinned ? currentQuestion?.sanma?.rule : undefined;
  const handleNext = useCallback(() => {
    if (isPinned) {
      const table = tableTokenOf(pinnedSanmaRule);
      router.push(
        `${AGARI_SCORE_PRACTICE_HREF}/play${table === undefined ? "" : `?${TABLE_PARAM}=${table}`}`,
      );
      return;
    }
    if (isChecking) return;
    scrollToPracticeAnchor();
    void requestQuestion();
  }, [isPinned, pinnedSanmaRule, router, isChecking, requestQuestion]);

  // 「わからない」: 無回答のまま正解を開示する（統計には入らない）。
  // 旧仕様のスキップ（開示なしで次問題へ）は、開示後の「次の問題へ」連打で代替できる
  const handleReveal = useCallback(() => {
    scrollToPracticeAnchor();
    revealAnswer();
  }, [revealAnswer]);

  const handleSubmit = useCallback(
    (answer: UserAnswer) => {
      scrollToPracticeAnchor();
      submitAnswer(answer, mode);

      if (
        autoAdvanceOnCorrect &&
        !useAgariScoreStore.getState().isRelatedQuestion
      ) {
        const state = useAgariScoreStore.getState();
        if (state.judgementResult?.isCorrect) {
          // 連続で解く練習なので既定より短く消す（見た目は GlobalToaster が持つ）
          toast.success(t("board.correct"), { duration: 1500 });
          void requestQuestion();
        }
      }
    },
    [submitAnswer, requestQuestion, mode, autoAdvanceOnCorrect, t],
  );

  if (isClient && generationFailed) {
    return (
      <GenerationFailedNotice
        related={isRelatedQuestion}
        translationNamespace="agariScore"
        onBackToSetup={() => router.push(AGARI_SCORE_PRACTICE_HREF)}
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

  // クライアントマウント前・問題生成前はどちらも本体と同形のスケルトンを表示し、
  // 実コンテンツへの差し替え時にレイアウトシフト（CLS）が起きないようにする。
  if (!isClient || !currentQuestion) {
    return <AgariScoreBoardSkeleton requireHanFu={requireHanFu} />;
  }

  const questionPanel = (
    <AgariQuestionPanel
      currentQuestion={currentQuestion}
      mode={mode}
      userAnswer={userAnswer}
      judgementResult={judgementResult}
      isAnswered={isAnswered}
      questionSeq={questionSeq}
      handleSubmit={handleSubmit}
      share={
        <ProblemShareButton
          key={questionSeq}
          problem={() => agariArchiveRequestOf(currentQuestion)}
          publicId={pinnedProblem?.publicId}
        />
      }
    >
      <Button size="lg" fullWidth onClick={handleNext} disabled={isChecking}>
        {t("result.next")}
      </Button>
    </AgariQuestionPanel>
  );

  return (
    // fillViewport はスクロール先をタイトル帯ではなくカード領域（本文）に置く。
    // 他の練習（challenge-shell / training-shell）と同じく、開始時も回答・開示・
    // 次へのたびに盤面が画面最上部へ来る（タイトルはスクロールで画面外へ送る）。
    <YakuPracticeHost>
      <ContentContainer id={PRACTICE_SCROLL_ANCHOR_ID} fillViewport>
        {/* 回答中だけ、見出しの右にヘルプツアーの「?」を添える（答え合わせでは
          説明する欄が無い）。その右に回答する項目の切り替えを常に置く（答え合わせ
          中に切り替えると次の問題から効く）。出題文（「この和了の点数を回答して
          ください」）は盤面を見れば分かることで、回答欄の上を混ませるだけなので置かない */}
        <PageTitle
          action={
            <span className="flex items-center gap-2">
              {!isAnswered && (
                <AgariScoreSpotlightTour
                  requireHanFu={requireHanFu}
                  exactHan={exactHan}
                  requireFuForMangan={requireFuForMangan}
                />
              )}
              <AnswerSettingsButton
                settingsStore={useAgariScoreSettingsStore}
                isLocked={isAnswered}
                tourId={AGARI_SCORE_TOUR_ID.answerSettings}
              />
            </span>
          }
        >
          {t("title")}
        </PageTitle>
        <HandPresentationNotice />

        {/* 要素間の余白を ContentContainer カードのパディング（p-4 sm:p-6 md:p-8）と同じ
          レスポンシブ値に揃え、最終要素である「終了する」の上下余白を均等にする。
          モバイル幅だけ、右下に浮く「問題を報告」のボタン（44px）の高さぶんを下に足し、
          「終了する」がボタンの下に隠れないようにする */}
        <div className="space-y-4 pb-11 sm:space-y-6 md:space-y-8 md:pb-0">
          {/* 三麻の問題では関連する練習（役別・符の練習）の入口を出さない。入口は
              この Provider の中でだけ出る。行き先の練習は四麻の保存問題から引くので、
              三麻の答え合わせから開くと別のルールの問題になる */}
          {currentQuestion.sanma === undefined ? (
            <YakuPracticeContext.Provider
              value={{ mode, origin: currentQuestion }}
            >
              {questionPanel}
            </YakuPracticeContext.Provider>
          ) : (
            questionPanel
          )}
          {/* 無料枠の残りと回答時間。どちらも無いときは何も描かない */}
          {(gate?.kind === "open" || showAnswerTime) && (
            <div className="space-y-1">
              {showAnswerTime && (
                <AnswerTimeBadge key={questionSeq} running={!isAnswered} />
              )}
              <PracticeQuotaRemaining
                remaining={gate?.kind === "open" ? gate.remaining : undefined}
                showPlanLink={!isAnswered}
              />
            </div>
          )}

          {/* Footer: 正解 / 不正解 カウンタ（旧・上部の "0 / 0" を移設） */}
          <ScoreCounter
            correct={stats.correct}
            incorrect={stats.total - stats.correct}
            correctLabel={t("board.correctLabel")}
            incorrectLabel={t("board.incorrectLabel")}
          />

          {/* Reveal / Quit: 他の練習（training-shell）と同じく、カウンタの下に
            「わからない」→「終了する」の順で縦に並べる。回答フォームの直下に
            置くと、この練習だけ正解開示の位置が違うことになる。
            回答・開示後も消さずに無効化して残すのは、終了リンクの位置を
            動かさないため */}
          <PracticeFooterActions>
            <div data-tour-id={AGARI_SCORE_TOUR_ID.reveal}>
              <PracticeFooterAction
                onClick={handleReveal}
                disabled={isAnswered}
              >
                {tt("revealButton")}
              </PracticeFooterAction>
            </div>
            <PracticeFooterAction onClick={handleBackToSetup}>
              {tt("exitButton")}
            </PracticeFooterAction>
          </PracticeFooterActions>
        </div>
        {isAnswered && (
          <ProblemReportButton
            problem={() => agariArchiveRequestOf(currentQuestion)}
            context="agari-score"
            sanmaRule={currentQuestion.sanma?.rule}
          />
        )}
      </ContentContainer>
    </YakuPracticeHost>
  );
}

/**
 * 点数計算練習のメインボード
 * 練習ボード
 *
 * play（クエリの出題条件で出題し続ける）と、問題ページ（`pinnedProblem` の
 * 1 問だけを解く）が使う。
 */
export function AgariScoreBoard({ pinnedProblem }: AgariScoreBoardProps) {
  return (
    <Suspense fallback={<AgariScoreBoardSkeleton />}>
      {/* 手牌の見せ方が決まるまで盤面をマウントしない。出題の開始・再開の
          判定（クエリの適用・回数制限のゲート）は盤面の effect のまま */}
      <HandPresentationProvider fallback={<AgariScoreBoardSkeleton />}>
        <AgariScoreBoardInner pinnedProblem={pinnedProblem} />
      </HandPresentationProvider>
    </Suspense>
  );
}
