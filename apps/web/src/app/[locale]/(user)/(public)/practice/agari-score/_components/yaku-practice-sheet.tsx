"use client";
import { TEXT_LINK_CLASSES } from "@/app/_components/_lib/link-classes";
import { recordYakuAnswer } from "../../_lib/yaku-answer-record";
import {
  useContext,
  useEffect,
  useRef,
  createContext,
  useState,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import {
  useYakuPracticeEntry,
  practiceEntryContent,
  useYakuPractice,
  type PracticeSheetProps,
  type YakuPracticeStart,
} from "@mahjong-scoring/features/practice/use-yaku-practice";
import {
  practiceContrastYaku,
  practiceTopicLabel,
} from "@mahjong-scoring/features/practice/yaku-practice";
import { PLAN_PAGE_HREF } from "@mahjong-scoring/features/billing/plans";
import { clientNavTarget } from "@/i18n/translated-publications";
import { buildSignInHref } from "@/lib/redirect";
import { usePageLocale } from "../../_hooks/use-page-locale";
import { Button } from "@/app/[locale]/(user)/_components/button";
import { useRuleSettingsStore } from "@/app/_hooks/use-rule-settings-store";
import { source, refreshAgariQuota } from "../../_hooks/use-practice-quota";

import { AgariQuestionPanel } from "./agari-question-panel";
import { YakuContrastNote } from "./yaku-contrast-note";

import { ContentContainer } from "@/app/[locale]/(user)/_components/content-container";
import { PageTitle } from "@/app/[locale]/(user)/_components/page-title";
import {
  PracticeFooterAction,
  PracticeFooterActions,
} from "../../_components/practice-footer-actions";
import { JudgementMark } from "../../_components/judgement-mark";
import { ScoreCounter } from "../../_components/score-counter";

const LaunchContext = createContext<
  ((start: YakuPracticeStart) => void) | null
>(null);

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
  const [start, setStart] = useState<YakuPracticeStart>();
  const scroll = useRef(0);
  useEffect(() => {
    if (!start) return;
    function restore() {
      setStart(undefined);
      requestAnimationFrame(() => window.scrollTo(0, scroll.current));
      onReturn?.();
    }
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [start, onReturn]);
  function launch(value: YakuPracticeStart) {
    scroll.current = window.scrollY;
    window.history.pushState({ yakuPractice: true }, "");
    setStart(value);
  }
  return (
    <LaunchContext.Provider value={launch}>
      <div hidden={!!start} className={start ? undefined : "contents"}>
        {children}
      </div>
      {start && (
        <YakuPracticeBoard start={start} close={() => window.history.back()} />
      )}
    </LaunchContext.Provider>
  );
}
export function YakuPracticeSheet({
  topic,
  close,
  children,
  fallback,
  pending,
}: PracticeSheetProps) {
  const t = useTranslations("reference.yaku.practice");

  const name = practiceTopicLabel(topic, t, useTranslations("yakuNames"));
  const title = t("title", { name });
  const entry = useYakuPracticeEntry(
    topic,
    close,
    useContext(LaunchContext),
    "",
    useRuleSettingsStore.getState,
    source,
    refreshAgariQuota,
    recordYakuAnswer,
  );
  return children(
    practiceEntryContent(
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
    ),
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
  const locale = usePageLocale();
  return failed ? (
    <Button fullWidth onClick={count ? next : retry}>
      {t("retry")}
    </Button>
  ) : quota?.remaining === 0 ? (
    <div className="space-y-2 text-center text-sm">
      <p>{t("exhausted")}</p>
      <a
        className={TEXT_LINK_CLASSES}
        href={
          clientNavTarget(
            quota.signedIn
              ? PLAN_PAGE_HREF
              : buildSignInHref(
                  window.location.pathname + window.location.search,
                ),
            locale,
          ).href
        }
      >
        {quota.signedIn ? t("plan") : t("login")}
      </a>
    </div>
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
  useEffect(() => {
    top.current?.focus({ preventScroll: true });
    top.current?.scrollIntoView?.({ block: "start" });
  }, [questionSeq, isAnswered]);
  if (!currentQuestion) return null;
  return (
    <div ref={top} tabIndex={-1} className="outline-none">
      <ContentContainer fillViewport>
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
