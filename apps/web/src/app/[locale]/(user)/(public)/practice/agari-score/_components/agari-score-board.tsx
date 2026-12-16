"use client";

import { YakuPracticeContext } from "@mahjong-scoring/features/practice/use-yaku-practice";
import { YakuPracticeSheet } from "./yaku-practice-sheet";
import { useEffect, useCallback, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { useLocalizedRouter } from "../../_hooks/use-localized-router";
import { Suspense } from "react";
import { isOya } from "@mahjong-scoring/core";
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
import { QuestionDisplay } from "./question-display";
import { TehaiMentsuBreakdown } from "../../_components/tehai-mentsu-breakdown";
import { AgariTehaiPatternNotes } from "../../_components/tehai-pattern-notes";
import { ScorePracticeAnswerForm } from "./score-practice-answer-form";
import { AgariScoreBoardSkeleton } from "./agari-score-board-skeleton";
import { HandPresentationNotice } from "../../_components/hand-presentation-notice";
import { HandPresentationProvider } from "../../_components/hand-presentation-provider";
import { GenerationFailedNotice } from "./generation-failed-notice";
import { ResultDisplay } from "./result-display";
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
  canResumePractice,
  usePracticeQuota,
} from "../../_hooks/use-practice-quota";
import { showsAnswerTime } from "@mahjong-scoring/features/quota/gate";
import { hasMentsuBreakdown } from "@mahjong-scoring/features/board/mentsu-breakdown";
import { AGARI_SCORE_PRACTICE_HREF } from "@mahjong-scoring/features/routes";
import { agariArchiveRequestOf } from "@mahjong-scoring/features/practice/archive/archive-request";
import { answerModeKey } from "@mahjong-scoring/features/practice/score/answer-mode";
import { useQuestionAnswerMode } from "@mahjong-scoring/features/practice/score/use-question-answer-mode";
import { ProblemReportButton } from "../../_components/problem-report-button";
import { AnswerSettingsButton } from "../../_components/answer-settings-button";

function AgariScoreBoardInner() {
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
  const tq = useTranslations("practiceQuota");
  // 問題の生成はサーバーの許可（無料枠の消費）を挟む。生成そのものは
  // 今までどおりブラウザ側のストアが行う
  const { requestQuestion, refreshGate, isChecking, gate } = usePracticeQuota(
    "agari-score",
    () => useAgariScoreStore.getState().generateNewQuestion(),
  );

  useEffect(() => {
    if (gate?.kind === "rateLimited") toast.error(tq("rateLimited"));
  }, [gate, tq]);
  // 出題条件を適用済みのクエリ文字列。undefined はこの盤面でまだ一度も
  // 初期化していないことを表す
  const appliedQueryRef = useRef<string | undefined>(undefined);

  // 練習開始直後、グローバルヘッダ分のオフセットを解消して問題を画面上部へ
  // 表示する。問題ができるのを待たない — スケルトン・無料枠の案内・生成失敗の
  // 表示もスクロール先の id を本体と同じ位置に持つので、最初に描く画面から
  // 送っておけば、問題に差し替わるときに跳ねない
  useScrollToElement(PRACTICE_SCROLL_ANCHOR_ID);

  // 出題条件はストア（モジュールスコープで、ページを離れても破棄されない）へ
  // 移し替えてから問題を作る。判定を「クエリが変わったか」で行うのが要点:
  //
  // - 「問題がまだ無いか」で見ると、前回の練習の問題が残っている限り初期化が
  //   走らず、教本から `?yaku=chiitoitsu` で入っても絞り込みが無視されて
  //   前回の問題（回答済みならその結果表示）がそのまま出る。ストアを空に
  //   戻すのは設定画面の「開始」だけなので、それ以外の経路で離れると必ず踏む
  // - マウント一度きりで見ると、同じ play のままクエリだけ変える遷移
  //   （平和の練習 → 七対子の練習）で条件が入れ替わらない
  // - 逆に「問題がまだ無いか」を条件に足すと、生成失敗（generationFailed）の
  //   ときに問題が入らないまま初期化を呼び続けて止まらなくなる
  //
  // 「クエリが変わったか」は 2 段で見る。このマウントの中（ref）と、ストアに
  // 残った問題がどの条件のものか（`appliedQuery`）。後者が同じなら盤面を
  // 離れて戻ってきただけ（料金ページを見てブラウザバック等）なので、解答中の
  // 問題を引き継ぎ、無料枠を消費し直さない。引き継げる条件は
  // `canResumePractice` が決める（上限で止まっていたら聞き直す等）。
  // リロードはストアごと消えるので対象外で、これまでどおり 1 問消費する
  useEffect(() => {
    if (!isClient) return;

    const query = searchParams.toString();
    if (appliedQueryRef.current === query) return;
    appliedQueryRef.current = query;

    const store = useAgariScoreStore.getState();
    if (
      store.appliedQuery === query &&
      canResumePractice("agari-score", {
        hasQuestion: store.currentQuestion !== undefined,
        generationFailed: store.generationFailed,
      })
    ) {
      // 残数と特典の表示だけ、離れている間の変化（購入・ログイン・日付）に
      // 追随させる。問題はそのまま
      if (store.currentQuestion) void refreshGate();
      return;
    }

    // 条件を移し、統計を戻し、前回の問題を消してから聞く。統計を戻さないと
    // 別の条件で入り直した練習の頭から前回の成績がカウンタに出たままになる。
    // 問題を消すのは、生成がサーバーの許可（無料枠の消費）を待ってから走る
    // ため — 消さないと返事が届くまで前回の問題（回答済みならその結果表示）が
    // 新しい条件の盤面に出たままになり、遅い回線では答えられる
    store.applyPracticeQuery(
      query,
      parseGeneratorOptionsFromParams(new URLSearchParams(query)),
      searchParams.get("problem") ?? undefined,
    );
    void requestQuestion();
  }, [isClient, searchParams, requestQuestion, refreshGate]);

  // 答え方（役・翻数と符・その細目）は出題条件と分けて、保存した設定ストアから
  // 読む。上のクエリの effect の依存に入れないのが要点 — 答え方の切り替えは
  // 出題ではないので、問題を作り直さず、成績を戻さず、無料枠を消費せず、
  // 回答時間の計測も止めない。答え方は回答欄と採点だけに効く。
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
  const { requireYaku, requireHanFu, exactHan, requireFuForMangan } = mode;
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
  const handleNext = useCallback(() => {
    if (isChecking) return;
    scrollToPracticeAnchor();
    void requestQuestion();
  }, [isChecking, requestQuestion]);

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

  return (
    // fillViewport はスクロール先をタイトル帯ではなくカード領域（本文）に置く。
    // 他の練習（challenge-shell / training-shell）と同じく、開始時も回答・開示・
    // 次へのたびに盤面が画面最上部へ来る（タイトルはスクロールで画面外へ送る）。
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
        {/* Question */}
        {/* 盤面はカードの先頭。タイトル帯との間に白帯が出ないよう上も詰める */}
        <QuestionDisplay
          question={currentQuestion}
          mobileFrame="fullBleedFlushTop"
          tourId={AGARI_SCORE_TOUR_ID.board}
        />

        {/* Answer area（開示時は userAnswer / judgementResult なしで結果表示を出す）
            答え合わせの組み方（面子分解 → 表 を 1 組にして、その下に「次の問題へ」）
            と余白は聴牌形の点数計算の結果（TenpaiScoreResult）と同じにする。
            面子分解は回答中もヒントとして同じ位置に出す（回答中は符と翻を書いた
            候補の切り替えを伏せる）。置き場所が手牌の直下なのは
            TehaiMentsuBreakdown の TSDoc のとおりで、回答の前後で入口が動かない
            よう、どちらの段階でも組の先頭に置く */}
        {isAnswered ? (
          <div className="space-y-4 sm:space-y-6">
            <div className="space-y-4">
              <TehaiMentsuBreakdown
                tehai={currentQuestion.tehai}
                context={currentQuestion}
              />
              <YakuPracticeContext.Provider
                value={{
                  Sheet: YakuPracticeSheet,
                  mode,
                  origin: currentQuestion,
                }}
              >
                <ResultDisplay
                  question={currentQuestion}
                  userAnswer={userAnswer}
                  result={judgementResult}
                  requireYaku={requireYaku}
                  requireHanFu={requireHanFu}
                  exactHan={exactHan}
                  requireFuForMangan={requireFuForMangan}
                  // 間違えやすい形に当たる問題だけ、注意書きの入口を答え合わせの面の
                  // 末尾（内訳の入口の下）に添える（既定では閉じている）
                  notes={
                    <AgariTehaiPatternNotes question={currentQuestion} flush />
                  }
                />
              </YakuPracticeContext.Provider>
            </div>
            <Button
              size="lg"
              fullWidth
              onClick={handleNext}
              disabled={isChecking}
            >
              {t("result.next")}
            </Button>
          </div>
        ) : (
          /* 面子分解のヒントとフォームは、盤面全体の余白ではなく近い間隔で組にする */
          <div className="space-y-4">
            {/* 七対子・国士無双は分解を持たない。包みごと置かず、ツアーが
                空の要素を照らさないようにする（無い対象はツアーが飛ばす） */}
            {hasMentsuBreakdown(currentQuestion.tehai, currentQuestion) && (
              <div data-tour-id={AGARI_SCORE_TOUR_ID.hint}>
                <TehaiMentsuBreakdown
                  tehai={currentQuestion.tehai}
                  context={currentQuestion}
                  hint
                />
              </div>
            )}
            {/* 答え方が変わったら回答欄を作り直し、入力をやり直させる。入力を
                残すと、点数だけを問う設定（選んだ時点で送る）へ切り替えたとき、
                選び済みの点数が送られず「回答する」も無い状態になる */}
            <ScorePracticeAnswerForm
              key={`${questionSeq}:${answerModeKey(mode)}`}
              onSubmit={handleSubmit}
              disabled={isAnswered}
              isTsumo={currentQuestion.isTsumo}
              isOya={isOya(currentQuestion.jikaze)}
              requireYaku={requireYaku}
              requireHanFu={requireHanFu}
              exactHan={exactHan}
              requireFuForMangan={requireFuForMangan}
              autoSubmit
            />
          </div>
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
            <PracticeFooterAction onClick={handleReveal} disabled={isAnswered}>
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
        />
      )}
    </ContentContainer>
  );
}

/**
 * 点数計算練習のメインボード
 * 練習ボード
 */
export function AgariScoreBoard() {
  return (
    <Suspense fallback={<AgariScoreBoardSkeleton />}>
      {/* 手牌の見せ方が決まるまで盤面をマウントしない。出題の開始・再開の
          判定（クエリの適用・回数制限のゲート）は盤面の effect のまま */}
      <HandPresentationProvider fallback={<AgariScoreBoardSkeleton />}>
        <AgariScoreBoardInner />
      </HandPresentationProvider>
    </Suspense>
  );
}
