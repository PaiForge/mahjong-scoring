import type { ScoreRange } from "@mahjong-scoring/core";
import { MACHI_TYPES } from "@mahjong-scoring/core/score/machi-fu";

import type { CurriculumChapterSlug } from "../../curriculum/registry";
import type { FacetCondition } from "../../problem-facets/categories";
import type { HandShape } from "./hand-shape-param";

/**
 * 和了形の点数計算の出題の絞り込み
 * 点数計算の絞り込み
 *
 * 省略した軸は絞り込まない（役は全部・点数帯は両方・手の形は両方）。
 */
export interface ScorePracticePick {
  /** 出題する役（日本語の役名、OR）。生成器が作れない役は無視される */
  readonly yaku?: readonly string[];
  /** 出題する点数帯 */
  readonly ranges?: readonly ScoreRange[];
  /** 手の形 */
  readonly handShape?: HandShape;
}

/** 章に対応する、カタログ外の練習 1 つ */
export interface LessonScorePractice {
  readonly pick: ScorePracticePick;
  /** ボタンの文言の辞書キー（名前空間付き） */
  readonly labelKey: string;
}

/**
 * 章に対応する、カタログ外の練習（和了形の点数計算の絞り込み）
 * 章の自由練習
 *
 * 点数の計算セクションの章は、章の内容そのままの出題（七対子だけ・平和だけ・
 * 門前の面子手だけ・鳴いた手だけ、いずれも満貫未満）を和了形の点数計算の絞り込みで
 * 持つ。カタログに登録された練習ではないので `practiceLinks`（記録対象・
 * おすすめ導線の前提。`practice/catalog.test.ts` が固定）では指せず、章の
 * 「関連する練習」の末尾にボタンで足す。以前は章本文の末尾に置いていたが、
 * 確認問題の「始める」と押して始めるボタンが 2 つ並ぶため、完了後の導線に
 * 移した。
 *
 * 絞り込みの中身だけをここに持ち、行き先の組み立ては各アプリが持つ（web は
 * URL のクエリ、アプリは盤面へ章の slug を渡す）。
 */
export const LESSON_SCORE_PRACTICES: Readonly<
  Partial<Record<CurriculumChapterSlug, LessonScorePractice>>
> = {
  "chiitoitsu-score": {
    pick: { yaku: ["七対子"], ranges: ["nonMangan"] },
    labelKey: "chiitoitsuScore.learn.practiceCta",
  },
  "pinfu-score": {
    pick: { yaku: ["平和"], ranges: ["nonMangan"] },
    labelKey: "pinfuScore.learn.practiceCta",
  },
  "menzen-mentsu-score": {
    pick: { handShape: "menzen", ranges: ["nonMangan"] },
    labelKey: "menzenMentsuScore.learn.practiceCta",
  },
  "furo-score": {
    pick: { handShape: "furo", ranges: ["nonMangan"] },
    labelKey: "furoScore.learn.practiceCta",
  },
};

/**
 * 章の slug（未検証の文字列でよい）から、その章の絞り込み練習を引く
 * 章の自由練習の取得
 */
export function lessonScorePractice(
  slug: string | undefined,
): LessonScorePractice | undefined {
  if (slug === undefined) return undefined;
  return Object.entries(LESSON_SCORE_PRACTICES).find(
    ([key]) => key === slug,
  )?.[1];
}

/**
 * 章の内容に対応する保存問題の条件（章の slug が紐付けの ID）
 * 章の保存問題条件
 *
 * レッスンの章末から、その場で解く練習（保存問題から引く。`practice/yaku-practice.ts` の
 * 題材 `lesson`）の出題条件。端末は章の slug だけを送り、サーバーと端末の両方がこの表から
 * 同じ条件を引く — 端末から任意の条件を受ける口を作らず、条件を直しても URL や保存値が
 * 変わらない。載っていない章には練習の入口を出さない。
 *
 * どの章も満貫未満に限る（章が教えるのは符と翻から点数を出す計算で、{@link
 * LESSON_SCORE_PRACTICES} の絞り込みと同じ範囲）。門前の面子手は待ちの形を持つ和了に
 * 限って七対子を除く。待ちの符の章は、符が付く待ち（嵌張・辺張・単騎）の手を出す。
 *
 * @design 雀頭の符・面子の符の章は載せない
 * 保存問題の属性は合計符と待ちの形しか持たず、雀頭・面子の加符で引けない。合計符で
 * 代用すると章の内容と関係の無い手が混ざる。
 */
export const LESSON_PROBLEM_CONDITIONS: Readonly<
  Partial<Record<CurriculumChapterSlug, FacetCondition>>
> = {
  "machi-fu": {
    machiIn: ["Kanchan", "Penchan", "Tanki"],
    scoreLevelIn: ["Normal"],
  },
  "chiitoitsu-score": { yakuAll: ["Chiitoitsu"], scoreLevelIn: ["Normal"] },
  "pinfu-score": { yakuAll: ["Pinfu"], scoreLevelIn: ["Normal"] },
  "menzen-mentsu-score": {
    isMenzen: true,
    machiIn: MACHI_TYPES,
    scoreLevelIn: ["Normal"],
  },
  "furo-score": { isMenzen: false, scoreLevelIn: ["Normal"] },
};

/**
 * 章の slug（未検証の文字列でよい）から、その章の保存問題の条件を引く
 * 章の保存問題条件の取得
 */
export function lessonProblemCondition(
  slug: string | undefined,
): FacetCondition | undefined {
  if (slug === undefined) return undefined;
  return Object.entries(LESSON_PROBLEM_CONDITIONS).find(
    ([key]) => key === slug,
  )?.[1];
}
