"use client";

import type { ReactNode } from "react";
import type { CurriculumChapterSlug } from "@mahjong-scoring/features/curriculum/registry";

import { PracticeTopicEntry } from "@/app/[locale]/(user)/(public)/practice/agari-score/_components/practice-topic-entry";

/**
 * レッスンの章末の、章の内容の問題をその場で解く入口
 * レッスン練習入口
 *
 * 保存問題から章の条件（features の `LESSON_PROBLEM_CONDITIONS`）で引いた問題を、
 * レッスンのページを離れずに解く。仕組みの全文は {@link PracticeTopicEntry}。受け皿
 * （`YakuPracticeHost`）はページの外枠（`LearnPageLayout`）が置く。
 *
 * 候補が無い・取得できないときは `fallback`（和了形の点数計算へ送る従来のボタン。
 * 持たない章は何も出さない）に替わるので、レッスンは必ず読める。
 *
 * @param slug 章の slug（条件を持つ章だけに置く）
 * @param fallback 候補が無い・取得できないときに出すもの
 * @param pending 候補の有無が分かるまで出すもの
 */
export function LessonPracticeEntry({
  slug,
  fallback,
  pending,
}: {
  readonly slug: CurriculumChapterSlug;
  readonly fallback?: ReactNode;
  readonly pending?: ReactNode;
}) {
  return (
    <PracticeTopicEntry
      topic={{ kind: "lesson", slug }}
      fallback={fallback}
      pending={pending}
    />
  );
}
