"use client";

import type { ReactNode } from "react";
import type { PracticeTopic } from "@mahjong-scoring/features/practice/yaku-practice";
import { YakuPracticeContext } from "@mahjong-scoring/features/practice/use-yaku-practice";

import { useIsClient } from "@/app/_hooks/use-is-client";

import { useAgariScoreSettingsStore } from "../_hooks/use-agari-score-settings-store";

import { YakuPracticeSheet } from "./yaku-practice-sheet";

/**
 * 盤面の外のページから、題材の問題をその場で解く入口
 * 題材練習入口
 *
 * 保存問題から題材（役・章の条件など）で引いた問題を、置かれたページを離れずに解く。
 * 出題・無料枠・戻り方は答え合わせからの練習と同じ仕組み（`YakuPracticeSheet` /
 * `YakuPracticeHost`）で、終了・中断するとページの同じ位置へ戻る。受け皿
 * （`YakuPracticeHost`）は置く側のページが外枠に置く。
 *
 * 開いただけでは残数の照会と候補の取得しかせず、無料枠は「練習する」を押して出題する
 * たびに 1 問使う。候補が無い・取得できないときは `fallback` に替わる。
 *
 * 答え方（役・翻数と符を問うか）は和了形の点数計算で保存した設定に従う。設定は
 * 端末ローカルで、ハイドレーションが終わるまで既定値なので、終わってから始める
 * （始めた後は答え方を固定するため、既定値で始めると保存した設定が効かない）。
 *
 * @param topic 題材
 * @param fallback 候補が無い・取得できないときに出すもの
 * @param pending 候補の有無が分かるまで出すもの
 * @param requireYaku 保存した設定によらず、役を答えさせる（役の復習の入口）
 */
export function PracticeTopicEntry({
  topic,
  fallback,
  pending,
  requireYaku: forceYaku = false,
}: {
  readonly topic: PracticeTopic;
  readonly fallback?: ReactNode;
  readonly pending?: ReactNode;
  readonly requireYaku?: boolean;
}) {
  const savedRequireYaku = useAgariScoreSettingsStore((s) => s.requireYaku);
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
        fromAnalysis: topic.kind === "yaku",
        mode: {
          requireYaku: forceYaku || savedRequireYaku,
          requireHanFu,
          exactHan,
          requireFuForMangan,
        },
      }}
    >
      <YakuPracticeSheet
        topic={topic}
        close={() => {}}
        fallback={fallback ?? null}
        pending={pending}
      >
        {(entry) => entry}
      </YakuPracticeSheet>
    </YakuPracticeContext.Provider>
  );
}
