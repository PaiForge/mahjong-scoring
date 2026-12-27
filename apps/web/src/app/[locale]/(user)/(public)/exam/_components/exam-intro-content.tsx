import type { ReactNode } from "react";

import { PracticeIntroContent } from "@/app/[locale]/(user)/(public)/practice/_components/practice-intro-content";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";
import type { PracticeMenuSlug } from "@mahjong-scoring/features/practice-menu-types";

import { resolveExamGateLinks } from "../_lib/exam-gate-links";
import { ExamConditions } from "./exam-conditions";
import { ExamGateLinksProvider } from "./exam-gate-links";

interface ExamIntroContentProps {
  /** ページの言語。開始導線の受験ゲートが、登録・道場をこの言語で張る */
  readonly locale: SupportedLocale;
  /** i18n ネームスペース（例: "pinfuExamChallenge"） */
  readonly namespace: string;
  /** 試験の練習スラッグ */
  readonly slug: PracticeMenuSlug;
  /** 問題方式のデモ */
  readonly howToPlay: ReactNode;
}

/**
 * 昇級試験の説明ページの本体
 * 昇級試験の説明
 *
 * どの試験の説明ページも、練習の説明（`PracticeIntroContent`）に次の 2 つを足す:
 * 開始ボタンの直前の受験条件（`ExamConditions`）と、開始導線の受験ゲートが
 * ページの言語で登録・道場へ張るための導線（`ExamGateLinksProvider`）。
 * 試験ごとに違うのは辞書・スラッグ・問題方式のデモだけ。
 */
export function ExamIntroContent({
  locale,
  namespace,
  slug,
  howToPlay,
}: ExamIntroContentProps) {
  return (
    <ExamGateLinksProvider links={resolveExamGateLinks(locale)}>
      <PracticeIntroContent
        namespace={namespace}
        slug={slug}
        howToPlay={howToPlay}
        notice={<ExamConditions slug={slug} />}
      />
    </ExamGateLinksProvider>
  );
}
