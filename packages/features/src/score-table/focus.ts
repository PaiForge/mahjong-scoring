import {
  clampHanToYakuman,
  isFu,
  isOya as isOyaJikaze,
  isRole,
  isWinType,
  roleOf,
  scoreTierForHan,
  winTypeOf,
} from "@mahjong-scoring/core";
import type { Fu, Role, ScoreQuestion, WinType } from "@mahjong-scoring/core";

import type { ScoreQuestionResult } from "../results/score-question-result";

import { HAN_COLS } from "./han-cols";
import type { ScoreTableViewMode } from "./score-grid";

/**
 * 点数表で注目させる和了（親子・ロンツモ・翻・符）
 * 点数表フォーカス
 *
 * 練習の答え合わせや結果一覧から「この和了は表のどこか」を指すための値。
 * 表示モードの初期値とハイライト対象の解決は
 * {@link resolveScoreTableFocus} が行う。
 */
export interface ScoreTableFocus {
  readonly role: Role;
  readonly winType: WinType;
  readonly han: number;
  /** 満貫以上で符が意味を持たない場合は undefined */
  readonly fu: Fu | undefined;
}

/** 符×翻表でハイライトするセル（翻の列 × 符の行） */
export interface NormalCellHighlight {
  readonly han: number;
  readonly fu: Fu;
}

/** focus を表の初期表示モードとハイライト対象に解決した結果 */
export interface ScoreTableFocusTarget {
  readonly viewMode: ScoreTableViewMode;
  /** 符×翻表のハイライト対象（viewMode が "normal" のときのみ） */
  readonly normalCell: NormalCellHighlight | undefined;
  /** 満貫以上の表でハイライトする区分キー（viewMode が "high_score" のときのみ） */
  readonly highScoreKey: string | undefined;
}

const NO_TARGET: ScoreTableFocusTarget = {
  viewMode: "normal",
  normalCell: undefined,
  highScoreKey: undefined,
};

/**
 * focus から表の初期表示モードとハイライト対象を解決する
 * ハイライト対象解決
 *
 * 4翻以下で符があるものは符×翻表のセルを指す（4翻の切り上げ満貫・
 * 70符以上の満貫もセル自体は存在し「満貫」と表示されるため、符の行を
 * 読む練習として符×翻表側を見せる）。5翻以上は符に依存しないため
 * 満貫以上の表の区分行を指す。
 */
export function resolveScoreTableFocus(
  focus: ScoreTableFocus | undefined,
): ScoreTableFocusTarget {
  if (focus === undefined) return NO_TARGET;

  if (focus.fu !== undefined && HAN_COLS.some((han) => han === focus.han)) {
    return {
      viewMode: "normal",
      normalCell: { han: focus.han, fu: focus.fu },
      highScoreKey: undefined,
    };
  }

  const tier = scoreTierForHan(clampHanToYakuman(focus.han));
  if (tier === undefined) return NO_TARGET;

  return {
    viewMode: "high_score",
    normalCell: undefined,
    highScoreKey: tier.key,
  };
}

interface ParseScoreTableFocusParams {
  readonly role: string | null;
  readonly winType: string | null;
  readonly han: string | null;
  readonly fu: string | null;
}

/**
 * クエリパラメータから focus を組み立てる
 * クエリフォーカス解析
 *
 * role / winType が不正・欠落なら子・ロンにフォールバックする
 * （タブ初期値も兼ねるため、翻・符が無くても値を返せる必要がある）。
 * han が欠落・不正なら focus 全体を undefined にする。
 * fu は有効な符の値でなければ無視する（満貫以上のリンクは fu を持たない）。
 */
export function parseScoreTableFocusFromParams(
  params: ParseScoreTableFocusParams,
): ScoreTableFocus | undefined {
  const role: Role =
    params.role !== null && isRole(params.role) ? params.role : "ko";
  const winType: WinType =
    params.winType !== null && isWinType(params.winType)
      ? params.winType
      : "ron";

  if (params.han === null) return undefined;
  const han = Number(params.han);
  if (!Number.isInteger(han) || han < 1) return undefined;

  const fuValue = params.fu === null ? Number.NaN : Number(params.fu);
  const fu = isFu(fuValue) ? fuValue : undefined;

  return { role, winType, han, fu };
}

interface ScoreTableFocusSource {
  readonly isOya: boolean;
  readonly isTsumo: boolean;
  readonly han: number;
  /** 符。満貫以上で符が点数に効かない出題は undefined */
  readonly fu?: number | undefined;
}

/**
 * 出題条件から点数表のハイライト位置を組み立てる
 * 点数表位置生成
 *
 * 答え合わせで正解の点数を押したとき、点数早見表のどのセルに着地させるかを
 * 決める。親子・ロンツモはタブの初期値、翻と符はセル（5翻以上は区分行）の
 * 位置になる（{@link resolveScoreTableFocus}）。
 *
 * 符は `Fu` に絞ってから渡す。出題側の符は数値のまま持つものがあり、表の
 * 行に無い値（切り上げ前の値など）を渡すとハイライトが宙に浮くため。
 */
export function scoreTableFocusOf({
  isOya,
  isTsumo,
  han,
  fu,
}: ScoreTableFocusSource): ScoreTableFocus {
  return {
    role: roleOf(isOya),
    winType: winTypeOf(isTsumo),
    han,
    fu: fu !== undefined && isFu(fu) ? fu : undefined,
  };
}

/**
 * 点数計算の問題から、その正解の点数表のハイライト位置を組み立てる
 * 問題の点数表位置生成
 *
 * 親子は自風、ロンツモは問題の和了方、翻と符は正解から引く。試験の盤面・
 * 答え合わせ・和了形の結果が同じ問題から同じセルに着地するよう、変換を
 * ここに 1 つだけ持つ（{@link scoreTableFocusOf}）。
 */
export function scoreTableFocusOfQuestion(
  question: Pick<ScoreQuestion, "jikaze" | "isTsumo" | "answer">,
): ScoreTableFocus {
  return scoreTableFocusOf({
    isOya: isOyaJikaze(question.jikaze),
    isTsumo: question.isTsumo,
    han: question.answer.han,
    fu: question.answer.fu,
  });
}

/**
 * 点数計算の結果 1 問から、その正解の点数表のハイライト位置を組み立てる
 * 結果の点数表位置生成
 *
 * 結果の一覧（web とアプリ）が、正解の点数を押したときに同じセルに着地するよう、
 * 変換をここに 1 つだけ持つ（{@link scoreTableFocusOf}）。
 */
export function scoreTableFocusOfResult(
  result: Pick<ScoreQuestionResult, "isOya" | "isTsumo" | "han" | "fu">,
): ScoreTableFocus {
  return scoreTableFocusOf({
    isOya: result.isOya,
    isTsumo: result.isTsumo,
    han: result.han,
    fu: result.fu,
  });
}
