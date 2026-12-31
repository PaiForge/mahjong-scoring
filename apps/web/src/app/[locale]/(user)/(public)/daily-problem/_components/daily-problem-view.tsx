import { getTranslations } from "next-intl/server";
import type { TableFormat } from "@mahjong-scoring/core";
import type { DailyProblemAnswerState } from "@mahjong-scoring/features/daily-problem/mobile-api";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";
import { PRACTICE_PATH } from "@mahjong-scoring/features/routes";

import { resolveNavTargetFor } from "@/app/[locale]/(user)/_components/_lib/locale-nav-target";
import { ContentContainer } from "@/app/[locale]/(user)/_components/content-container";
import {
  JapaneseOnlyMark,
  LocaleNavLink,
} from "@/app/[locale]/(user)/_components/locale-nav-link";
import { PageTitle } from "@/app/[locale]/(user)/_components/page-title";
import { TableModeContent } from "@/app/[locale]/(user)/_components/table-mode-content";
import { AgariScorePracticeBanner } from "@/app/[locale]/(user)/(public)/practice/_components/practical-practice-banners";
import { PRACTICE_SCROLL_ANCHOR_ID } from "@/app/[locale]/(user)/(public)/practice/_lib/scroll-anchor";
import { YakuPracticeHost } from "@/app/[locale]/(user)/(public)/practice/agari-score/_components/yaku-practice-sheet";
import { TEXT_LINK_CLASSES } from "@/app/_components/_lib/link-classes";
import { getOptionalUser } from "@/lib/auth";
import { readDailyProblemAnswer } from "@/lib/daily-problem/answers";
import { getDailyProblem } from "@/lib/daily-problem/today";
import { logExternalError } from "@/lib/log-error";

import { DAILY_PROBLEM_TITLE_KEYS } from "../_lib/title-keys";
import {
  DailyProblemAnswerSettings,
  DailyProblemAnswerSettingsProvider,
} from "./daily-problem-answer-settings";
import { DailyProblemBoard } from "./daily-problem-board";

/**
 * 今日の解答を読む。読めなければ未解答として扱う（「解答済み」の注記を省くだけ）
 */
async function readTodayAnswer(
  userId: string,
  day: string,
  tableFormat: TableFormat,
): Promise<DailyProblemAnswerState | undefined> {
  try {
    return await readDailyProblemAnswer(userId, day, tableFormat);
  } catch (error: unknown) {
    logExternalError(
      "DailyProblemPage",
      "本日の問題の解答を読めなかった",
      error,
    );
    return undefined;
  }
}

/**
 * 本日の問題のページの中身（四麻と三麻で共通）
 * 本日の問題本体
 *
 * 四麻（`/daily-problem`）と三麻（`/daily-problem/sanma`）の 2 つのページが、形式だけを
 * 変えて描く。どちらの問題を出すかは URL だけで決まり、端末の四麻 / 三麻の切り替えは
 * 見ない（モードは URL の意味を変えない。`resolveTableMode` の説明）。
 *
 * 答え合わせのあとの「もっと解く」のカードだけは、行き先（和了形の点数計算の説明
 * ページ）が今のモードで出題を変えるので、カードの牌姿もモードに合わせる。
 */
export async function DailyProblemView({
  locale,
  tableFormat,
}: {
  readonly locale: SupportedLocale;
  readonly tableFormat: TableFormat;
}) {
  const [t, tNav, user, problem] = await Promise.all([
    getTranslations("dailyProblem"),
    getTranslations("nav"),
    getOptionalUser(),
    getDailyProblem(new Date(), tableFormat),
  ]);
  const title = t(DAILY_PROBLEM_TITLE_KEYS[tableFormat]);

  if (problem === undefined) {
    const practiceList = resolveNavTargetFor(PRACTICE_PATH, locale);
    return (
      <ContentContainer breadcrumb={[{ label: title }]}>
        <PageTitle>{title}</PageTitle>
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-surface-500">
            {t("board.unavailable")}
          </p>
          <p>
            <LocaleNavLink
              navTarget={practiceList}
              linkKind="plain"
              className={`text-sm ${TEXT_LINK_CLASSES}`}
            >
              {t("board.toPractice")}
              {practiceList.crossLocale && (
                <JapaneseOnlyMark label={tNav("language.japaneseOnly")} />
              )}
            </LocaleNavLink>
          </p>
        </div>
      </ContentContainer>
    );
  }

  const initialAnswer = user
    ? await readTodayAnswer(user.id, problem.day, tableFormat)
    : undefined;

  return (
    // 見出しは ContentContainer の直下に置き、カードの外（タイトル帯）へ引き上げさせる。
    // 右の切り替えは盤面の状態を Provider 越しに受ける（盤面と一緒に key で作り直す）
    <DailyProblemAnswerSettingsProvider
      key={`${user?.id ?? "anonymous"}:${tableFormat}:${problem.day}`}
    >
      {/* 練習の play 画面・体験ページと同じく、スクロール先をカード領域（盤面）に置く */}
      <YakuPracticeHost>
        <ContentContainer
          id={PRACTICE_SCROLL_ANCHOR_ID}
          fillViewport
          breadcrumb={[{ label: title }]}
        >
          <PageTitle action={<DailyProblemAnswerSettings />}>{title}</PageTitle>
          <DailyProblemBoard
            userId={user?.id}
            payload={problem.payload}
            day={problem.day}
            initialAnswer={initialAnswer}
            practiceCard={
              <TableModeContent
                yonma={<AgariScorePracticeBanner planLink="whenExhausted" />}
                sanma={
                  <AgariScorePracticeBanner
                    planLink="whenExhausted"
                    tableFormat="sanma"
                  />
                }
              />
            }
            homeTarget={resolveNavTargetFor("/", locale)}
          />
        </ContentContainer>
      </YakuPracticeHost>
    </DailyProblemAnswerSettingsProvider>
  );
}
