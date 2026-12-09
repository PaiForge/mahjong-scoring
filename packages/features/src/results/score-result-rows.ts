import { scoreLevelNameKey, type ScoreQuestion } from "@mahjong-scoring/core";

import { formatHan, formatPayment } from "../practice/score/format-answer";
import { formatScoreAnswer } from "./format-score-answer";
import { paymentToScoreTableAnswer } from "./payment-adapter";
import type { ScoreResultView } from "./score-result-view";

/**
 * 答え合わせの「あなたの回答」の値
 * 回答セル
 *
 * - `judged` — 値と正誤（色と記号を付けて出す）
 * - `unanswered` — その行には答えていない（未回答の印を出す）
 *
 * 和了形の結果（{@link buildScoreResultValueRows}）と役なしのマスの結果
 * （`buildNoYakuResultRows`）で共有し、各アプリは同じ部品で描く。
 */
export type ResultAnswerCell =
  | {
      readonly kind: "judged";
      readonly value: string;
      readonly isCorrect: boolean;
    }
  | { readonly kind: "unanswered" };

/** 未回答のセル（同じ値を使い回す） */
export const UNANSWERED_CELL: ResultAnswerCell = { kind: "unanswered" };

/**
 * 答え合わせの値の行（翻数・符・点数）の 1 行
 * 結果の値の行
 */
export interface ScoreResultValueRow {
  /** あなたの回答 */
  readonly answer: ResultAnswerCell;
  /** 正解の値（「3翻」「40符」「3900点」） */
  readonly correct: string;
  /**
   * 正解の値に括弧で添える補足（翻数を数で答える設定の、満貫以上の区分名「満貫」等）。
   * web は正解の値だけを押せる文字にして補足はその外に置くため、値と分けて持つ
   */
  readonly correctNote?: string;
}

/** 和了形の答え合わせの値の行一式 */
export interface ScoreResultValueRows {
  readonly han: ScoreResultValueRow;
  /** 符の行。満貫以上で符を答えさせないときは無い（`showsFu`） */
  readonly fu: ScoreResultValueRow | undefined;
  readonly score: ScoreResultValueRow;
}

/** 値の行を組むのに使う翻訳と表示モード */
export interface ScoreResultValueRowsOptions {
  /** `agariScore` 名前空間の翻訳関数（`form.options.*` / `result.*` を引く） */
  readonly t: (key: string) => string;
  /** `scoreTable` 名前空間の翻訳関数（区分名 `scoreTable.<区分>` を引く） */
  readonly tScoreTable: (key: string) => string;
  /** 翻数を数で答える設定か（偽なら満貫以上を区分名で出す） */
  readonly exactHan: boolean;
  readonly allowDoubleYakuman: boolean;
  /**
   * 翻数・符・点数で答えなかった回答を翻数の行に一言で出すとき（聴牌形の
   * 点数計算で「役なし」と答えたマス）。不正解として出す
   */
  readonly answerSummary?: string;
}

/**
 * 和了形の答え合わせの値の行（翻数・符・点数）を組む
 * 結果の値の行組み立て
 *
 * web とアプリの `ResultDisplay` が同じ値を出すための共有部分で、表の形
 * （web の 3 列の表 / アプリの一覧の行）と押したときの振る舞いは各アプリが
 * 持つ。役の行は役のチップを並べるので、ここでは組まない。
 *
 * - 翻数の回答は、翻数を答えさせる設定（`judgedHanFu`）なら値と正誤、
 *   `answerSummary` があればそれを不正解として、どちらも無ければ未回答の印
 * - 翻数を数で答える設定（`exactHan` が真）で満貫以上なら、正解の翻数に区分名を
 *   `correctNote` として添える（今の言語の辞書で引く）
 * - 点数の回答は、答えていれば（`judged`）支払いの書式で値と正誤
 *
 * @param view - {@link import("./score-result-view").resolveScoreResultView} の結果
 * @param answer - 出題の正解
 * @param options - 翻訳関数と表示モード
 */
export function buildScoreResultValueRows(
  view: Pick<ScoreResultView, "judged" | "judgedHanFu" | "showsFu">,
  answer: ScoreQuestion["answer"],
  {
    t,
    tScoreTable,
    exactHan,
    allowDoubleYakuman,
    answerSummary,
  }: ScoreResultValueRowsOptions,
): ScoreResultValueRows {
  const { judged, judgedHanFu, showsFu } = view;
  const hanDisplay = (han: number) =>
    formatHan(han, { t, exactHan, allowDoubleYakuman });
  const fuDisplay = (fu: number | undefined) =>
    `${fu ?? "-"}${t("form.options.fuSuffix")}`;

  const hanAnswer: ResultAnswerCell = judgedHanFu
    ? {
        kind: "judged",
        value:
          judgedHanFu.answer.han === undefined
            ? "-"
            : hanDisplay(judgedHanFu.answer.han),
        isCorrect: judgedHanFu.result.isHanCorrect,
      }
    : answerSummary !== undefined
      ? { kind: "judged", value: answerSummary, isCorrect: false }
      : UNANSWERED_CELL;

  const scoreLevelKey = exactHan
    ? scoreLevelNameKey(answer.scoreLevel)
    : undefined;

  return {
    han: {
      answer: hanAnswer,
      correct: hanDisplay(answer.han),
      correctNote:
        scoreLevelKey === undefined ? undefined : tScoreTable(scoreLevelKey),
    },
    fu: showsFu
      ? {
          answer: judgedHanFu
            ? {
                kind: "judged",
                value: fuDisplay(judgedHanFu.answer.fu),
                isCorrect: judgedHanFu.result.isFuCorrect,
              }
            : UNANSWERED_CELL,
          correct: fuDisplay(answer.fu),
        }
      : undefined,
    score: {
      answer: judged
        ? {
            kind: "judged",
            value: formatPayment(judged.answer, false, { t }),
            isCorrect: judged.result.isScoreCorrect,
          }
        : UNANSWERED_CELL,
      correct: formatScoreAnswer(
        paymentToScoreTableAnswer(answer.payment),
        (key) => t(`form.options.${key}`),
        { ronSuffix: t("result.pointSuffix") },
      ),
    },
  };
}
