"use client";
import { useContext } from "react";
import { useTranslations } from "next-intl";
import { isOya } from "@mahjong-scoring/core";
import {
  YakuPracticeContext,
  useYakuPractice,
  type PracticeSheetProps,
} from "@mahjong-scoring/features/practice/use-yaku-practice";
import { yakuLabel } from "@mahjong-scoring/features/yaku/yaku-labels";
import { PLAN_PAGE_HREF } from "@mahjong-scoring/features/billing/plans";
import { clientNavTarget } from "@/i18n/translated-publications";
import { buildSignInHref } from "@/lib/redirect";
import { usePageLocale } from "../../_hooks/use-page-locale";
import { Button } from "@/app/[locale]/(user)/_components/button";
import { useRuleSettingsStore } from "@/app/_hooks/use-rule-settings-store";
import { source, refreshAgariQuota } from "../../_hooks/use-practice-quota";
import { QuestionDisplay } from "./question-display";
import { ResultDisplay } from "./result-display";
import { ScorePracticeAnswerForm } from "./score-practice-answer-form";

export function YakuPracticeSheet({
  name,
  close,
  children,
}: PracticeSheetProps) {
  const t = useTranslations("reference.yaku.practice");
  const locale = usePageLocale();
  const title = t("title", {
    name: yakuLabel(name, useTranslations("yakuNames")),
  });
  const practice = useContext(YakuPracticeContext)!;
  const session = useYakuPractice(
    name,
    practice.origin,
    "",
    useRuleSettingsStore.getState,
    source,
    refreshAgariQuota,
    practice.mode,
  );
  const {
    board,
    index,
    size,
    complete,
    quota,
    busy,
    failed,
    count,
    mode,
    next,
    submit,
    retry,
  } = session;
  const question = board.currentQuestion;
  const controls = failed ? (
    <Button fullWidth onClick={count ? next : retry}>
      {t("retry")}
    </Button>
  ) : quota?.remaining === 0 ? (
    <div className="space-y-2 text-center text-sm">
      <p>{t("exhausted")}</p>
      <a
        className="text-action underline"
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
      <Button fullWidth disabled={busy} onClick={next}>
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
  if (!question)
    return children(
      controls && (
        <div className="mt-4 space-y-3 rounded-xl bg-surface-50 p-4 text-center">
          <h3 className="font-bold">{title}</h3>
          {controls}
        </div>
      ),
    );
  return (
    <YakuPracticeContext.Provider value={null}>
      <div key={board.questionSeq} className="space-y-4 py-3">
        <h3 tabIndex={-1} ref={focusQuestion} className="text-center font-bold">
          {title} · {index}/{size}
        </h3>
        <QuestionDisplay question={question} />
        {board.isAnswered ? (
          <>
            <ResultDisplay
              question={question}
              userAnswer={board.userAnswer}
              result={board.judgementResult}
              {...mode}
            />
            {complete && (
              <p className="text-center font-bold">
                {t("result", { total: size, correct: board.stats.correct })}
              </p>
            )}
            {controls}
          </>
        ) : (
          <>
            <ScorePracticeAnswerForm
              onSubmit={submit}
              isTsumo={question.isTsumo}
              isOya={isOya(question.jikaze)}
              {...mode}
            />
            <Button fullWidth variant="secondary" onClick={board.revealAnswer}>
              {t("reveal")}
            </Button>
          </>
        )}
        <Button fullWidth variant="secondary" onClick={close}>
          {t("back")}
        </Button>
      </div>
    </YakuPracticeContext.Provider>
  );
}

function focusQuestion(node: HTMLHeadingElement | null) {
  node?.focus({ preventScroll: true });
  node?.scrollIntoView?.({ block: "start" });
}
