import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { resolveNavTargetFor } from "@/app/[locale]/(user)/_components/_lib/locale-nav-target";
import { LinkButton } from "@/app/[locale]/(user)/_components/link-button";
import { SectionTitle } from "@/app/[locale]/(user)/_components/section-title";
import { PracticeTopicEntry } from "@/app/[locale]/(user)/(public)/practice/agari-score/_components/practice-topic-entry";
import { YakuPracticeHost } from "@/app/[locale]/(user)/(public)/practice/agari-score/_components/yaku-practice-sheet";
import { TEXT_LINK_CLASSES } from "@/app/_components/_lib/link-classes";
import { SkeletonBar } from "@/app/_components/skeleton-bar";
import { createPrivateMetadata } from "@/app/_lib/metadata";
import { prepareRouteLocale } from "@/i18n/route-locale";
import { requireConfirmedUser } from "@/lib/auth";
import { getYakuAnswerSummary } from "@/lib/yaku-answers/store";
import {
  MYPAGE_WEAK_YAKU_PATH,
  practiceHref,
  REFERENCE_YAKU_PATH,
} from "@mahjong-scoring/features/routes";
import { yakuLabel } from "@mahjong-scoring/features/yaku/yaku-labels";
import {
  analyzeYakuWeakness,
  MIN_ANSWERS_FOR_ANALYSIS,
  MIN_EXPECTED_FOR_MISSED,
  MIN_WRONG,
  MISSED_RATE_THRESHOLD,
} from "@mahjong-scoring/features/yaku-weakness/analysis";
import { YAKU_ANSWER_RECORD_LIMIT } from "@mahjong-scoring/features/yaku-weakness/record";

import { confirmedGuardOptions } from "../../_lib/guard-options";
import { MypageSubpageLayout } from "../_components/mypage-subpage-layout";

import { ClearYakuAnswersButton } from "./_components/clear-yaku-answers-button";

/**
 * 苦手な役
 *
 * @description
 * 役を選んで答えた解答の記録（`yaku_answer_records`。直近 200 回分）から、見落としの多い役と
 * 誤って選ぶことの多い役を挙げ、その役の問題をその場で解けるようにする。判定
 * （features の `analyzeYakuWeakness`）の根拠の回数と、対象にした解答の数、判定のしかた、
 * 何を保存しているかを同じページに出し、本人が記録を消せる。記録は本人にしか見せない。
 *
 * @flow
 * マイページの「苦手な役」→ このページ。役ごとの「練習する」で、役別の練習（保存問題から
 * その役の手を 3 問。無料枠は和了形の点数計算と共有）をページを離れずに解き、終えると
 * 同じ位置へ戻る。復習なので、保存した設定によらず役を答えさせる。
 * 解答が 10 回に満たないうちは、あと何回で分析できるかと、役の練習への入口を出す。
 */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/mypage/weak-yaku">): Promise<Metadata> {
  const locale = await prepareRouteLocale(params, "/mypage/weak-yaku");
  return createPrivateMetadata("mypage", "weakYaku.pageTitle", { locale });
}

const PANEL_CLASSES = "rounded-panel border border-panel bg-card p-4";
const BODY_CLASSES = "text-sm leading-relaxed text-surface-600";

export default async function WeakYakuPage({
  params,
}: PageProps<"/[locale]/mypage/weak-yaku">) {
  const locale = await prepareRouteLocale(params, "/mypage/weak-yaku");
  const { user } = await requireConfirmedUser(
    confirmedGuardOptions(MYPAGE_WEAK_YAKU_PATH, locale),
  );
  const [t, tYaku, summary] = await Promise.all([
    getTranslations("mypage.weakYaku"),
    getTranslations("yakuNames"),
    getYakuAnswerSummary(user.id),
  ]);
  const analysis = analyzeYakuWeakness(summary);
  const referenceHref = resolveNavTargetFor(REFERENCE_YAKU_PATH, locale).href;

  return (
    <YakuPracticeHost>
      <MypageSubpageLayout title={t("pageTitle")}>
        <div className="space-y-8">
          <div className="space-y-1">
            <p className={BODY_CLASSES}>
              {t("intro", { limit: YAKU_ANSWER_RECORD_LIMIT })}
            </p>
            <p className="text-sm font-semibold text-foreground">
              {t("answers", { count: analysis.answers })}
            </p>
          </div>

          <section>
            <SectionTitle>{t("weakTitle")}</SectionTitle>
            {!analysis.enough ? (
              <div className={`space-y-3 ${PANEL_CLASSES}`}>
                <p className="text-sm font-semibold text-foreground">
                  {t("notEnough", {
                    remaining: MIN_ANSWERS_FOR_ANALYSIS - analysis.answers,
                    min: MIN_ANSWERS_FOR_ANALYSIS,
                  })}
                </p>
                <p className={BODY_CLASSES}>{t("notEnoughHint")}</p>
                <LinkButton
                  href={resolveNavTargetFor(practiceHref("yaku"), locale).href}
                >
                  {t("startPractice")}
                </LinkButton>
              </div>
            ) : analysis.weak.length === 0 ? (
              <p className={`${BODY_CLASSES} ${PANEL_CLASSES}`}>{t("none")}</p>
            ) : (
              <ul className="space-y-3">
                {analysis.weak.map((item) => (
                  <li
                    key={item.name}
                    data-testid="weak-yaku-item"
                    className={PANEL_CLASSES}
                  >
                    <h3 className="font-bold text-foreground">
                      {yakuLabel(item.name, (key) => tYaku(key))}
                    </h3>
                    <ul className={`mt-1 space-y-0.5 ${BODY_CLASSES}`}>
                      {item.missesOften && (
                        <li>
                          {t("missed", {
                            expected: item.expected,
                            missed: item.missed,
                          })}
                        </li>
                      )}
                      {item.picksWrongly && (
                        <li>{t("wrong", { wrong: item.wrong })}</li>
                      )}
                    </ul>
                    <PracticeTopicEntry
                      topic={{ kind: "yaku", name: item.name }}
                      requireYaku
                      pending={
                        <SkeletonBar radius="xl" className="mt-4 h-28 w-full" />
                      }
                      fallback={
                        <p className={`mt-3 ${BODY_CLASSES}`}>
                          {t("noProblems")}{" "}
                          <Link
                            href={referenceHref}
                            className={TEXT_LINK_CLASSES}
                          >
                            {t("openReference")}
                          </Link>
                        </p>
                      }
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <SectionTitle>{t("criteriaTitle")}</SectionTitle>
            <ul className={`list-disc space-y-1 pl-5 ${BODY_CLASSES}`}>
              <li>
                {t("criteriaMissed", {
                  minExpected: MIN_EXPECTED_FOR_MISSED,
                  rate: Math.round(MISSED_RATE_THRESHOLD * 100),
                })}
              </li>
              <li>{t("criteriaWrong", { minWrong: MIN_WRONG })}</li>
              <li>{t("criteriaScoreOnly")}</li>
              <li>{t("criteriaPrompted")}</li>
            </ul>
          </section>

          <section>
            <SectionTitle>{t("recordTitle")}</SectionTitle>
            <div className="space-y-3">
              <p className={BODY_CLASSES}>{t("recordWhat")}</p>
              <p className={BODY_CLASSES}>
                {t("recordLimit", { limit: YAKU_ANSWER_RECORD_LIMIT })}
              </p>
              {analysis.answers > 0 && <ClearYakuAnswersButton />}
            </div>
          </section>
        </div>
      </MypageSubpageLayout>
    </YakuPracticeHost>
  );
}
