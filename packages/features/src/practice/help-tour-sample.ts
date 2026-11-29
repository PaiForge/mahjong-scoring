import {
  generateValidScoreQuestion,
  generateValidTenpaiScoreQuestion,
  isOya,
  judgeMachiSelection,
} from "@mahjong-scoring/core";
import type {
  JudgementResult,
  MachiCellAnswer,
  ScoreQuestion,
  TenpaiScoreQuestion,
  UserAnswer,
} from "@mahjong-scoring/core";

import {
  cellKeyOf,
  listCellRefs,
  type MachiCellRef,
} from "./tenpai-score/cell-ref";
import {
  cellAnswerFormatters,
  correctCellAnswerOf,
  type CellAnswerFormatters,
  type FormatCellAnswerOptions,
} from "./tenpai-score/format-cell-answer";

/**
 * ヘルプツアーの結果スライドで見せる「全問正解」の判定
 * ヘルプツアーの正解判定
 */
export const HELP_TOUR_ALL_CORRECT: JudgementResult = {
  isCorrect: true,
  isHanCorrect: true,
  isFuCorrect: true,
  isScoreCorrect: true,
  isYakuCorrect: true,
};

/**
 * 辞書の `{fields, select, hanFu {…} other {…}}` に渡す答え方
 * 回答欄の答え方
 *
 * ヘルプ・ツアーの文言は、回答欄に翻数・符があるか（`requireHanFu`）で
 * 「翻・符・点数」と「点数」を言い分ける。設定と違う欄を案内すると、
 * 従った人が回答できなくなる。
 */
export function answerFieldsOf(requireHanFu: boolean): {
  readonly fields: "hanFu" | "scoreOnly";
} {
  return { fields: requireHanFu ? "hanFu" : "scoreOnly" };
}

/**
 * 和了形の点数計算のヘルプで見せるサンプル。副露・七対子なしの分かりやすい手
 * 和了形ヘルプサンプル生成
 */
export function generateAgariHelpSample(): ScoreQuestion | undefined {
  return generateValidScoreQuestion({
    includeFuro: false,
    includeChiitoi: false,
  });
}

/**
 * 聴牌形の点数計算のヘルプで見せるサンプル。副露なしの分かりやすい手
 * 聴牌形ヘルプサンプル生成
 */
export function generateTenpaiHelpSample(): TenpaiScoreQuestion | undefined {
  return generateValidTenpaiScoreQuestion({ includeFuro: false });
}

/**
 * 見本の回答を出題設定の答え方にそろえる
 * 見本回答の整形
 *
 * 翻数と符を問わない設定では回答欄が点数だけになり、回答は翻数・符を
 * 持たない。見本の答え合わせも同じ形にして、設定と違う回答を見せない。
 */
export function helpSampleAnswer(
  answer: UserAnswer,
  requireHanFu: boolean,
): UserAnswer {
  return requireHanFu ? answer : { ...answer, han: undefined, fu: undefined };
}

/**
 * 聴牌形のサンプルの全マスを正解で埋めた回答と、その判定
 * 聴牌形ヘルプ正解マス生成
 *
 * @param options.requireHanFu - 翻数と符も答える設定か（既定 true）。
 *   false なら回答を点数だけにする（{@link helpSampleAnswer}）
 */
export function buildTenpaiHelpCells(
  question: TenpaiScoreQuestion,
  { requireHanFu = true }: { readonly requireHanFu?: boolean } = {},
): {
  readonly answers: Readonly<Record<string, MachiCellAnswer>>;
  readonly results: Readonly<Record<string, JudgementResult>>;
} {
  const answers: Record<string, MachiCellAnswer> = {};
  const results: Record<string, JudgementResult> = {};
  const answerOf = (cell: Readonly<ScoreQuestion> | undefined) => {
    const answer = correctCellAnswerOf(cell);
    return answer.kind === "score"
      ? { ...answer, answer: helpSampleAnswer(answer.answer, requireHanFu) }
      : answer;
  };
  for (const wait of question.waits) {
    answers[cellKeyOf({ agariHai: wait.agariHai, isTsumo: true })] = answerOf(
      wait.tsumo,
    );
    answers[cellKeyOf({ agariHai: wait.agariHai, isTsumo: false })] = answerOf(
      wait.ron,
    );
  }
  for (const cell of listCellRefs(question)) {
    results[cellKeyOf(cell)] = HELP_TOUR_ALL_CORRECT;
  }
  return { answers, results };
}

/**
 * 聴牌形の見本の盤面（ヘルプツアー・プレビュー）でマスを描く整形関数
 * 聴牌形見本マス整形
 *
 * 見本は端末のルール設定を読まず、翻は範囲（`exactHan: false`）で、
 * ダブル役満の点数は出さずに描く。親子だけは出題から決める。web と
 * モバイルのヘルプ・プレビューが同じ見え方になるよう、ここで固定する。
 */
export function tenpaiHelpCellFormatters(
  question: TenpaiScoreQuestion,
  { t, noYakuLabel }: Pick<FormatCellAnswerOptions, "t" | "noYakuLabel">,
): CellAnswerFormatters {
  return cellAnswerFormatters({
    t,
    noYakuLabel,
    exactHan: false,
    allowDoubleYakuman: false,
    isOya: isOya(question.jikaze),
  });
}

/**
 * マスのスライドで見せる途中経過 — ツモ列は回答済み、ロン列は選択中
 * 聴牌形ヘルプ途中経過
 *
 * @param answers - {@link buildTenpaiHelpCells} の全マスの正解の回答
 */
export function tenpaiHelpProgress(
  question: TenpaiScoreQuestion,
  answers: Readonly<Record<string, MachiCellAnswer>>,
): {
  readonly tsumoAnswers: Readonly<Record<string, MachiCellAnswer>>;
  readonly ronCells: readonly MachiCellRef[];
} {
  const tsumoAnswers: Record<string, MachiCellAnswer> = {};
  const ronCells: MachiCellRef[] = [];
  for (const cell of listCellRefs(question)) {
    const key = cellKeyOf(cell);
    if (cell.isTsumo) tsumoAnswers[key] = answers[key];
    else ronCells.push(cell);
  }
  return { tsumoAnswers, ronCells };
}

/** 聴牌形のヘルプツアーの 3 枚（待ち牌・マス・答え合わせ）に渡す値 */
export interface TenpaiHelpTour {
  /** 待ち牌のスライドで選んだ状態にする待ち牌（正解のすべて） */
  readonly waits: readonly TenpaiScoreQuestion["waits"][number]["agariHai"][];
  /** {@link waits} の判定（待ち牌・答え合わせのスライドで見せる） */
  readonly machiJudgement: ReturnType<typeof judgeMachiSelection>;
  /** 全マスの正解の回答（答え合わせのスライド） */
  readonly answers: Readonly<Record<string, MachiCellAnswer>>;
  /** 全マスの判定（答え合わせのスライド。すべて正解） */
  readonly results: Readonly<Record<string, JudgementResult>>;
  /** マスのスライドで回答済みにするツモ列の回答 */
  readonly tsumoAnswers: Readonly<Record<string, MachiCellAnswer>>;
  /** マスのスライドで選択中にするロン列のマス */
  readonly ronCells: readonly MachiCellRef[];
  /** マスの回答の整形（1 行） */
  readonly formatAnswer: CellAnswerFormatters["formatAnswer"];
  /** マスの回答の整形（行に分ける。答え合わせのスライド） */
  readonly formatAnswerLines: CellAnswerFormatters["formatAnswerLines"];
}

/**
 * 聴牌形のヘルプツアーで見せる値をまとめて組む
 * 聴牌形ヘルプツアー組み立て
 *
 * web とモバイルのヘルプツアーが同じ見本を同じ途中経過で見せるよう、
 * 正解のマス（{@link buildTenpaiHelpCells}）・整形（{@link tenpaiHelpCellFormatters}）・
 * マスのスライドの途中経過（{@link tenpaiHelpProgress}）を 1 か所で組む。
 * 描く部品（スライドの枠・盤面）は各アプリが持つ。
 *
 * @param options.requireHanFu - 翻数と符も答える設定か（設定画面の値）
 * @param options.t - 点数の辞書（`agariScore`）
 * @param options.noYakuLabel - 役なしのマスの短い文言
 */
export function buildTenpaiHelpTour(
  question: TenpaiScoreQuestion,
  {
    requireHanFu,
    t,
    noYakuLabel,
  }: { readonly requireHanFu: boolean } & Pick<
    FormatCellAnswerOptions,
    "t" | "noYakuLabel"
  >,
): TenpaiHelpTour {
  const waits = question.waits.map((wait) => wait.agariHai);
  const { answers, results } = buildTenpaiHelpCells(question, {
    requireHanFu,
  });
  const { formatAnswer, formatAnswerLines } = tenpaiHelpCellFormatters(
    question,
    { t, noYakuLabel },
  );
  const { tsumoAnswers, ronCells } = tenpaiHelpProgress(question, answers);
  return {
    waits,
    machiJudgement: judgeMachiSelection(question, waits),
    answers,
    results,
    tsumoAnswers,
    ronCells,
    formatAnswer,
    formatAnswerLines,
  };
}
