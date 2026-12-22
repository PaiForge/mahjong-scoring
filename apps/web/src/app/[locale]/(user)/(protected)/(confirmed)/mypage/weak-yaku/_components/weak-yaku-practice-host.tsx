"use client";

import { useRouter } from "next/navigation";
import { useCallback, type ReactNode } from "react";

import { YakuPracticeHost } from "@/app/[locale]/(user)/(public)/practice/agari-score/_components/yaku-practice-sheet";
import { waitForYakuAnswers } from "@/app/[locale]/(user)/(public)/practice/_lib/yaku-answer-record";

/**
 * 「苦手な役」のページの練習の受け皿
 * 苦手な役の練習受け皿
 *
 * 練習から戻ったら、送信中の解答の記録を待ってから集計を読み直す（このページは
 * マウントしたままなので、読み直さないと練習前の回数が残る）。
 */
export function WeakYakuPracticeHost({
  children,
}: {
  readonly children: ReactNode;
}) {
  const router = useRouter();
  const refresh = useCallback(() => {
    void waitForYakuAnswers().then(() => router.refresh());
  }, [router]);
  return <YakuPracticeHost onReturn={refresh}>{children}</YakuPracticeHost>;
}
