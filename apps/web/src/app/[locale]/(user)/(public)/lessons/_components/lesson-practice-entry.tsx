"use client";

import type { ReactNode } from "react";
import type { CurriculumChapterSlug } from "@mahjong-scoring/features/curriculum/registry";
import { YakuPracticeContext } from "@mahjong-scoring/features/practice/use-yaku-practice";

import { useIsClient } from "@/app/_hooks/use-is-client";
import { useAgariScoreSettingsStore } from "@/app/[locale]/(user)/(public)/practice/agari-score/_hooks/use-agari-score-settings-store";
import { YakuPracticeSheet } from "@/app/[locale]/(user)/(public)/practice/agari-score/_components/yaku-practice-sheet";

/**
 * レッスンの章末の、章の内容の問題をその場で解く入口
 * レッスン練習入口
 *
 * 保存問題から章の条件（features の `LESSON_PROBLEM_CONDITIONS`）で引いた問題を、
 * レッスンのページを離れずに解く。出題・無料枠・戻り方は答え合わせからの練習と同じ
 * 仕組み（`YakuPracticeSheet` / `YakuPracticeHost`）で、終了・中断すると章末の同じ
 * 位置へ戻る。受け皿（`YakuPracticeHost`）はページの外枠（`LearnPageLayout`）が置く。
 *
 * 開いただけでは残数の照会と候補の取得しかせず、無料枠は「練習する」を押して出題する
 * たびに 1 問使う。候補が無い・取得できないときは `fallback`（和了形の点数計算へ送る
 * 従来のボタン。持たない章は何も出さない）に替わるので、レッスンは必ず読める。
 *
 * 答え方（役・翻数と符を問うか）は和了形の点数計算で保存した設定に従う。設定は
 * 端末ローカルで、ハイドレーションが終わるまで既定値なので、終わってから始める
 * （始めた後は答え方を固定するため、既定値で始めると保存した設定が効かない）。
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
  const requireYaku = useAgariScoreSettingsStore((s) => s.requireYaku);
  const requireHanFu = useAgariScoreSettingsStore((s) => s.requireHanFu);
  const exactHan = useAgariScoreSettingsStore((s) => s.exactHan);
  const requireFuForMangan = useAgariScoreSettingsStore(
    (s) => s.requireFuForMangan,
  );
  if (!useIsClient()) return pending ?? null;
  return (
    <YakuPracticeContext.Provider
      value={{
        Sheet: YakuPracticeSheet,
        mode: { requireYaku, requireHanFu, exactHan, requireFuForMangan },
      }}
    >
      <YakuPracticeSheet
        topic={{ kind: "lesson", slug }}
        close={() => {}}
        fallback={fallback ?? null}
        pending={pending}
      >
        {(entry) => entry}
      </YakuPracticeSheet>
    </YakuPracticeContext.Provider>
  );
}
