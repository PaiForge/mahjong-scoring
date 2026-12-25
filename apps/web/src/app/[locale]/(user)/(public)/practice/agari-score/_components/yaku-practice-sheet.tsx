"use client";
import { recordYakuAnswer } from "../../_lib/yaku-answer-record";
import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  useYakuPracticeEntry,
  isPracticeBlocked,
  practiceEntryContent,
  useYakuPractice,
  type PracticeSheetProps,
  type YakuPracticeBlocked,
  type YakuPracticeLaunch,
  type YakuPracticeStart,
} from "@mahjong-scoring/features/practice/use-yaku-practice";
import {
  practiceContrastYaku,
  practiceTopicLabel,
} from "@mahjong-scoring/features/practice/yaku-practice";
import { Button } from "@/app/[locale]/(user)/_components/button";
import { useRuleSettingsStore } from "@/app/_hooks/use-rule-settings-store";
import { source, refreshAgariQuota } from "../../_hooks/use-practice-quota";

import { AgariQuestionPanel } from "./agari-question-panel";
import { QuotaExhaustedLink } from "./quota-exhausted-link";
import { YakuContrastNote } from "./yaku-contrast-note";
import { LaunchContext } from "./yaku-practice-launch-context";

import { ContentContainer } from "@/app/[locale]/(user)/_components/content-container";
import { PageTitle } from "@/app/[locale]/(user)/_components/page-title";
import { useScrollToElement } from "../../_hooks/use-scroll-to-element";
import {
  scrollToAnchor,
  TOPIC_PRACTICE_SCROLL_ANCHOR_ID,
} from "../../_lib/scroll-anchor";
import { PracticeQuotaPaywall } from "../../_components/practice-quota-paywall";
import {
  PracticeFooterAction,
  PracticeFooterActions,
} from "../../_components/practice-footer-actions";
import { JudgementMark } from "../../_components/judgement-mark";
import { ScoreCounter } from "../../_components/score-counter";

/**
 * 元の盤面はマウントしたまま残し、解説の展開状態とスクロール位置を保つ。
 *
 * @param onReturn 練習を閉じて元のページに戻ったときに呼ぶ（元のページは
 *   マウントしたままなので、練習で変わる値を出すページはここで読み直す）
 */
export function YakuPracticeHost({
  children,
  onReturn,
}: {
  children: ReactNode;
  onReturn?: () => void;
}) {
  const [opened, setOpened] = useState<YakuPracticeLaunch>();
  const scroll = useRef(0);
  useEffect(() => {
    if (!opened) return;
    function restore() {
      setOpened(undefined);
      requestAnimationFrame(() => window.scrollTo(0, scroll.current));
      onReturn?.();
    }
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [opened, onReturn]);
  function launch(value: YakuPracticeLaunch) {
    scroll.current = window.scrollY;
    window.history.pushState({ yakuPractice: true }, "");
    setOpened(value);
  }
  const close = () => window.history.back();
  return (
    <LaunchContext.Provider value={launch}>
      <div hidden={!!opened} className={opened ? undefined : "contents"}>
        {children}
      </div>
      {opened &&
        (isPracticeBlocked(opened) ? (
          <YakuPracticePaywall blocked={opened} close={close} />
        ) : (
          <YakuPracticeBoard start={opened} close={close} />
        ))}
    </LaunchContext.Provider>
  );
}

/**
 * 盤面の代わりに開く無料枠切れの案内。通常の練習のペイウォールと同じ画面で、
 * 末尾のリンクだけ元のページへ戻す
 */
function YakuPracticePaywall({
  blocked,
  close,
}: {
  readonly blocked: YakuPracticeBlocked;
  readonly close: () => void;
}) {
  const t = useTranslations("reference.yaku.practice");
  const name = practiceTopicLabel(
    blocked.topic,
    t,
    useTranslations("yakuNames"),
  );
  const top = useRef<HTMLDivElement>(null);
  // 内訳の位置までスクロールした状態で開くので、案内の本文を先頭に見せる
  useScrollToElement(TOPIC_PRACTICE_SCROLL_ANCHOR_ID);
  useEffect(() => {
    top.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div ref={top} tabIndex={-1} className="outline-none">
      <PracticeQuotaPaywall
        menu="agari-score"
        anchorId={TOPIC_PRACTICE_SCROLL_ANCHOR_ID}
        title={t("title", { name })}
        limit={blocked.limit}
        signedIn={blocked.signedIn}
        backLabel={t(blocked.backKey ?? "back")}
        onBackToSetup={close}
      />
    </div>
  );
}

/**
 * 練習を始めること自体が目的の場所（苦手な役のページ・レッスンの末尾）に置く、
 * 見出しとボタンの入口。答え合わせの中では 1 行の入口（`PracticeEntryRows`）を使う
 * 練習入口シート
 */
export function YakuPracticeSheet({
  topic,
  fallback,
  pending,
}: PracticeSheetProps) {
  const t = useTranslations("reference.yaku.practice");

  const name = practiceTopicLabel(topic, t, useTranslations("yakuNames"));
  const title = t("title", { name });
  const entry = useYakuPracticeEntry(
    topic,
    () => {},
    useContext(LaunchContext),
    "",
    useRuleSettingsStore.getState,
    source,
    refreshAgariQuota,
    recordYakuAnswer,
  );
  return practiceEntryContent(
    entry,
    () => (
      <div className="mt-4 space-y-3 rounded-xl bg-surface-50 p-4 text-center">
        <h3 className="font-bold">{title}</h3>
        {/* 付く手だけが出ると思って解くと、付かない手を見落とす。始める前に断る */}
        {practiceContrastYaku(topic) && entry.session.count > 0 && (
          <p className="text-sm">{t("mixed", { name })}</p>
        )}
        <Controls session={entry.session} next={entry.begin} />
      </div>
    ),
    { fallback, pending },
  );
}
function Controls({
  session,
  next,
}: {
  session: ReturnType<typeof useYakuPractice>;
  next: () => void;
}) {
  const t = useTranslations("reference.yaku.practice");
  const { index, complete, quota, busy, failed, count, retry } = session;
  return quota?.remaining === 0 ? (
    <div className="space-y-2 text-center text-sm">
      <p>{t("exhausted")}</p>
      <QuotaExhaustedLink signedIn={quota.signedIn} />
    </div>
  ) : failed ? (
    <Button fullWidth onClick={count ? next : retry}>
      {t("retry")}
    </Button>
  ) : count > 0 ? (
    <div className="space-y-2 text-center text-sm">
      <Button
        fullWidth
        size="lg"
        variant={complete ? "secondary" : "primary"}
        disabled={busy}
        onClick={next}
      >
        {complete
          ? t("more", { count })
          : index
            ? t("next")
            : t("start", { count })}
      </Button>
      {typeof quota?.remaining === "number" && (
        <p>{t("remaining", { count: quota.remaining })}</p>
      )}
    </div>
  ) : null;
}
function YakuPracticeBoard({
  start,
  close,
}: {
  start: YakuPracticeStart;
  close: () => void;
}) {
  const t = useTranslations("reference.yaku.practice");
  const title = t("title", {
    name: practiceTopicLabel(start.topic, t, useTranslations("yakuNames")),
  });
  const session = useYakuPractice(
    start.topic,
    undefined,
    "",
    useRuleSettingsStore.getState,
    source,
    refreshAgariQuota,
    start.mode,
    start,
  );
  const { board, index, size, mode, complete } = session;
  const backKey = start.backKey ?? "back";
  const {
    currentQuestion,
    isAnswered,
    questionSeq,
    stats,
    userAnswer,
    judgementResult,
  } = board;

  const score = useTranslations("agariScore");
  const top = useRef<HTMLDivElement>(null);
  // 通常の練習と同じく、見出しは画面の外へ送って盤面を先頭に見せる。開いたときは
  // すぐに、解答・次の問題で表示が替わったときは滑らかに送る
  useScrollToElement(TOPIC_PRACTICE_SCROLL_ANCHOR_ID);
  const shown = `${questionSeq}:${isAnswered}`;
  const lastShown = useRef(shown);
  useEffect(() => {
    top.current?.focus({ preventScroll: true });
    if (lastShown.current === shown) return;
    lastShown.current = shown;
    scrollToAnchor(TOPIC_PRACTICE_SCROLL_ANCHOR_ID);
  }, [shown]);
  if (!currentQuestion) return null;
  return (
    <div ref={top} tabIndex={-1} className="outline-none">
      <ContentContainer id={TOPIC_PRACTICE_SCROLL_ANCHOR_ID} fillViewport>
        <PageTitle>
          {title} · {index}/{size}
        </PageTitle>
        <div className="space-y-4 sm:space-y-6 md:space-y-8">
          <AgariQuestionPanel
            currentQuestion={currentQuestion}
            mode={mode}
            userAnswer={userAnswer}
            judgementResult={judgementResult}
            isAnswered={isAnswered}
            questionSeq={questionSeq}
            handleSubmit={session.submit}
          >
            <YakuContrastNote topic={start.topic} question={currentQuestion} />
            {complete && (
              <div role="status" className="space-y-3 text-center font-bold">
                <p>{t("result", { total: size, correct: stats.correct })}</p>
                <ol className="flex items-center justify-center gap-3">
                  {session.verdicts.map((correct, i) => (
                    <li key={i}>
                      {correct === undefined ? (
                        <span
                          aria-label={t("reveal")}
                          className="flex size-8 items-center justify-center rounded-full bg-surface-100 text-surface-500"
                        >
                          —
                        </span>
                      ) : (
                        <JudgementMark
                          variant="badge"
                          verdict={correct ? "correct" : "incorrect"}
                          label={score(
                            correct
                              ? "board.correctLabel"
                              : "board.incorrectLabel",
                          )}
                        />
                      )}
                    </li>
                  ))}
                </ol>
                <Button fullWidth size="lg" onClick={close}>
                  {t(backKey)}
                </Button>
              </div>
            )}
            <Controls session={session} next={session.next} />
          </AgariQuestionPanel>
          {!complete && (
            <>
              <ScoreCounter
                correct={stats.correct}
                incorrect={stats.total - stats.correct}
                correctLabel={score("board.correctLabel")}
                incorrectLabel={score("board.incorrectLabel")}
              />
              <PracticeFooterActions>
                <PracticeFooterAction
                  disabled={isAnswered}
                  onClick={board.revealAnswer}
                >
                  {t("reveal")}
                </PracticeFooterAction>
                <PracticeFooterAction onClick={close}>
                  {t(backKey)}
                </PracticeFooterAction>
              </PracticeFooterActions>
            </>
          )}
        </div>
      </ContentContainer>
    </div>
  );
}
