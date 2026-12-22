import type { ReactNode } from "react";
import type { PracticeTopic } from "@mahjong-scoring/features/practice/yaku-practice";
import { YakuPracticeContext } from "@mahjong-scoring/features/practice/use-yaku-practice";

import { useAgariScoreSettingsStore } from "../../../hooks/use-score-settings-store";
import { useSavedAnswerMode } from "../answer-settings";

import { YakuPracticeSheet } from "./yaku-practice-sheet";

/**
 * 盤面の外の画面から、題材の問題を解く入口
 * 題材練習入口
 *
 * 保存問題から題材（役・章の条件など）で引いた問題を解く。出題・無料枠は答え合わせからの
 * 練習と同じ仕組み（`YakuPracticeSheet`）で、盤面はルートのレイアウトの受け皿
 * （`YakuPracticeHost`）が別の画面として開き、戻ると元の画面の同じ位置に帰る。
 *
 * 開いただけでは残数の照会と候補の取得しかせず、無料枠は「練習する」を押して出題する
 * たびに 1 問使う。候補が無い・取得できないときは `fallback` に替わる。答え方は
 * 和了形の点数計算で保存した設定に従う。
 *
 * @param topic 題材
 * @param fallback 候補が無い・取得できないときに出すもの
 * @param requireYaku 保存した設定によらず、役を答えさせる（役の復習の入口）
 */
export function PracticeTopicEntry({
  topic,
  fallback,
  requireYaku = false,
}: {
  readonly topic: PracticeTopic;
  readonly fallback?: ReactNode;
  readonly requireYaku?: boolean;
}) {
  const saved = useSavedAnswerMode(useAgariScoreSettingsStore);
  const mode = requireYaku ? { ...saved, requireYaku: true } : saved;
  return (
    <YakuPracticeContext.Provider
      value={{
        Sheet: YakuPracticeSheet,
        fromAnalysis: topic.kind === "yaku",
        mode,
      }}
    >
      <YakuPracticeSheet
        topic={topic}
        close={() => {}}
        fallback={fallback || null}
      >
        {(entry) => entry}
      </YakuPracticeSheet>
    </YakuPracticeContext.Provider>
  );
}
