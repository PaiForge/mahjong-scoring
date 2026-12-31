import { SCORE_FILTERABLE_YAKU, type SanmaRuleId } from "@mahjong-scoring/core";
import {
  buildScoreGeneratorOptions,
  type ScoreGeneratorOptions,
} from "@mahjong-scoring/features/practice/score/generator-options";
import type { ScorePracticePick } from "@mahjong-scoring/features/practice/score/lesson-practices";
import type { ScoreSettingsState } from "@mahjong-scoring/features/settings/use-score-settings-store";

/** 出題条件を組むのに読む設定の値 */
export type ScoreSettingsValues = Pick<
  ScoreSettingsState,
  | "requireYaku"
  | "requireHanFu"
  | "exactHan"
  | "requireFuForMangan"
  | "targetScoreRanges"
  | "targetYaku"
  | "includeParent"
  | "includeChild"
>;

/**
 * 設定から出題条件を組む
 * 出題条件解析
 *
 * web の `parseGeneratorOptionsFromParams` と同じ組み立て（`buildScoreGeneratorOptions`）を
 * 通す。設定に手の形は無いので門前・副露の両方、役の絞り込みは生成器が安定して作れる役
 * （`SCORE_FILTERABLE_YAKU`）に限る。
 *
 * 章の「関連する練習」から開いたときは、章の絞り込み（`pick`）で出題する。
 * web が章のリンクのクエリだけで出題するのと同じく、点数帯・親子・役・手の形は
 * 設定を読まない（省略した軸は絞り込まない）。答え方（判定モード）は設定のまま。
 *
 * 三麻で新しい問題を作るのは、設定どおりに出題する和了形の点数計算だけ。章の
 * 絞り込みから開いたときは、三麻のルールを渡されても四麻で出題する — 章は四麻の
 * ルールで書かれている。リンクの盤面から始める 1 問目はこの条件に依らず、四麻か
 * 三麻かを盤面が決める（features の `createAgariScoreStore`）。
 *
 * @param withYakuFilter 役の絞り込みを読むか（聴牌形の点数計算は持たない）
 * @param pick 章の絞り込み。無ければ設定どおり
 * @param sanmaRule 三麻のルール。四麻のモードと、三麻に対応していない聴牌形の点数計算は
 *   渡さない
 */
export function readGeneratorOptions(
  settings: Readonly<ScoreSettingsValues>,
  withYakuFilter: boolean,
  pick?: ScorePracticePick,
  sanmaRule?: SanmaRuleId,
): ScoreGeneratorOptions {
  if (pick !== undefined) {
    const ranges = pick.ranges ?? [];
    return buildScoreGeneratorOptions({
      includeNonMangan: ranges.length === 0 || ranges.includes("nonMangan"),
      includeManganPlus: ranges.length === 0 || ranges.includes("manganPlus"),
      includeParent: true,
      includeChild: true,
      requiredYaku: (pick.yaku ?? []).filter((name) =>
        SCORE_FILTERABLE_YAKU.includes(name),
      ),
      handShape: pick.handShape,
    });
  }
  return buildScoreGeneratorOptions({
    includeNonMangan: settings.targetScoreRanges.includes("nonMangan"),
    includeManganPlus: settings.targetScoreRanges.includes("manganPlus"),
    includeParent: settings.includeParent,
    includeChild: settings.includeChild,
    requiredYaku: withYakuFilter
      ? settings.targetYaku.filter((name) =>
          SCORE_FILTERABLE_YAKU.includes(name),
        )
      : [],
    handShape: undefined,
    sanmaRule,
  });
}
