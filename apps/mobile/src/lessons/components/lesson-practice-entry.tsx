import type { ReactNode } from "react";
import type { CurriculumChapterSlug } from "@mahjong-scoring/features/curriculum/registry";

import { PracticeTopicEntry } from "../../practice/endless/agari-score/practice-topic-entry";

/**
 * レッスンの章末の、章の内容の問題をその場で解く入口（web の `LessonPracticeEntry`）
 * レッスン練習入口
 *
 * 保存問題から章の条件（features の `LESSON_PROBLEM_CONDITIONS`）で引いた問題を解く。
 * 出題・無料枠は答え合わせからの練習と同じ仕組み（`YakuPracticeSheet`）で、盤面は
 * レッスンの上に全画面で開き、閉じるとレッスンの同じ位置に戻る（レッスンの画面は
 * スタックに残る）。受け皿（`YakuPracticeHost`）はルートのレイアウトが置く。
 *
 * 開いただけでは残数の照会と候補の取得しかせず、無料枠は「練習する」を押して出題する
 * たびに 1 問使う。候補が無い・取得できないときは `fallback`（和了形の点数計算へ送る
 * 従来のボタン。持たない章は何も出さない）に替わる。答え方は和了形の点数計算で
 * 保存した設定に従う。
 *
 * @param slug 章の slug（条件を持つ章だけに置く）
 * @param fallback 候補が無い・取得できないときに出すもの
 */
export function LessonPracticeEntry({
  slug,
  fallback,
}: {
  readonly slug: CurriculumChapterSlug;
  readonly fallback?: ReactNode;
}) {
  return (
    <PracticeTopicEntry topic={{ kind: "lesson", slug }} fallback={fallback} />
  );
}
