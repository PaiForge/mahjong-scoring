import { orderFuHan, type FuHanOrder } from "../settings/fu-han-order";
import {
  haiIdToMpsz,
  isFuRelevant,
  isOya,
  judgeScoreTableAnswer,
  formatMpsz,
  resolveSanmaTsumoTotals,
} from "@mahjong-scoring/core";
import type {
  FuDetail,
  RuleConfig,
  AgariTehaiPatternQuestion,
  SanmaScene,
  SanmaTsumoTotals,
  ScoreQuestion,
  ScoreTableAnswer,
  YakuDetail,
} from "@mahjong-scoring/core";

import type { ScoreQuestionDisplayData } from "../board/tehai-context";
import { z } from "zod";

import { createSessionStorageParser } from "./create-session-storage-parser";
import { parseMarkers, parseQuestionTiles } from "./parse-question-tiles";
import type { QuestionTilesSnapshot } from "./parse-question-tiles";
import { paymentToScoreTableAnswer } from "./payment-adapter";
import {
  answerOutcomeSchema,
  fuDetailSchema,
  questionTilesSnapshotSchema,
  ruleConfigSchema,
  sanmaSceneSchema,
  scoreTableAnswerSchema,
  toAnswerOutcome,
  yakuDetailSchema,
  type AnswerOutcome,
} from "./result-schemas";

/**
 * 出題内容のスナップショット（結果ページでの手牌再表示用）
 * 出題スナップショット
 *
 * sessionStorage を経由する都合上、ブランド型（Tehai14 等）はそのまま
 * 往復できないため、total-fu 練習と同様に牌はすべて MPSZ 文字列に落として
 * 保存する。
 */
export interface ScoreQuestionSnapshot extends QuestionTilesSnapshot {
  /** ドラ表示牌（MPSZ） */
  readonly doraMarkers: readonly string[];
  /** リーチ有無 */
  readonly isRiichi: boolean;
  /** 裏ドラ表示牌（MPSZ）。リーチしている問題だけが持つ */
  readonly uraDoraMarkers?: readonly string[];
  /**
   * 役の内訳（ドラ・裏ドラを含む）
   *
   * 各役の翻数を合計すると出題の翻数になる（出題側で揃えている。core の
   * `han-consistency.test.ts` 参照）。結果ページで「なぜその翻数になるのか」を
   * 示すために持つ。
   */
  readonly yakuDetails: readonly YakuDetail[];
  /**
   * 符の内訳（切り上げ前。副底から待ち符まで）
   *
   * 結果ページで「なぜその符になるのか」を示すために持つ。要約行の
   * 「30符」だけでは、符を積み上げる級（1級・初段）で間違えた人が数え直せない。
   * 5 翻以上の問題では符が点数に効かないため持たない。3 翻 70 符のように
   * 符で満貫に届いた問題は、満貫になった理由を示すため持つ。
   */
  readonly fuDetails?: readonly FuDetail[];
  /**
   * 採点に使ったルール設定
   *
   * 結果ページの面子分解で候補を正解と同じ設定で評価するために持つ。
   */
  readonly ruleConfig: RuleConfig;
  /**
   * 三麻の局面。三麻の問題だけが持ち、四麻の結果にはキーごと無い
   */
  readonly sanma?: SanmaScene;
  /**
   * 三麻のツモで受け取る合計と、四麻でツモったときの合計
   *
   * 三麻のツモの問題だけが持つ。結果ページの補足（ツモ損）のための値で、
   * 復元した結果からは採点し直せない（役満の数え方などが揃わない）ので、
   * 出題のときに求めて保存する。
   */
  readonly sanmaTsumoTotals?: SanmaTsumoTotals;
}

/**
 * 1問ごとの結果データ（点数系練習共通）
 * 点数問題結果
 */
export interface ScoreQuestionResult {
  /** 親かどうか */
  readonly isOya: boolean;
  /** ツモかどうか */
  readonly isTsumo: boolean;
  /** 翻数 */
  readonly han: number;
  /** 符。満貫以上の問題では符に依存しないため省略される */
  readonly fu?: number;
  /** 正解の支払い情報 */
  readonly correctAnswer: ScoreTableAnswer;
  /** ユーザーの回答。時間切れで答えられなかった問題では持たない */
  readonly userAnswer?: ScoreTableAnswer;
  /** 正解・不正解・時間切れ */
  readonly outcome: AnswerOutcome;
  /**
   * 支払いが役満何個分か（0 = 役満役なし、1 = 役満、2 = ダブル役満）。
   *
   * 翻数の内訳の合計が正解の支払いより大きいとき（役満に役牌・リーチの翻が
   * 乗った手、合算しない設定の複合役満）に「26翻 → 役満」の注記を出すために
   * 持つ。点数表早引きの結果は持たない（出題が翻数と符だけで役満単位を
   * 持たず、注記の元になる役の内訳も無い）
   */
  readonly yakumanMultiplier?: number;
  /**
   * 出題内容。結果ページで手牌・ドラを再表示するために持つ。
   * 点数表早引きの結果は持たない（出題が手牌を持たない。
   * `practice/score-table/types.ts`）
   */
  readonly question?: ScoreQuestionSnapshot;
}

/**
 * 出題から保存用スナップショットを組み立てる
 * 出題スナップショット生成
 */
export function toScoreQuestionSnapshot(
  question: ScoreQuestion,
): ScoreQuestionSnapshot {
  const sanmaTsumoTotals = resolveSanmaTsumoTotals(question);
  return {
    tehai: formatMpsz(question.tehai),
    agariHai: haiIdToMpsz(question.agariHai),
    bakaze: haiIdToMpsz(question.bakaze),
    jikaze: haiIdToMpsz(question.jikaze),
    doraMarkers: question.doraMarkers.map(haiIdToMpsz),
    isRiichi: question.isRiichi,
    uraDoraMarkers: question.uraDoraMarkers?.map(haiIdToMpsz),
    yakuDetails: question.yakuDetails,
    fuDetails:
      question.fuDetails !== undefined && isFuRelevant(question.answer.han)
        ? question.fuDetails
        : undefined,
    ruleConfig: question.ruleConfig,
    ...(question.sanma === undefined ? {} : { sanma: question.sanma }),
    ...(sanmaTsumoTotals === undefined ? {} : { sanmaTsumoTotals }),
  };
}

/**
 * 出題と回答から保存用の結果データを組み立てる
 * 点数問題結果生成
 *
 * 点数計算の出題（{@link ScoreQuestion}）を解く練習・試験で共有する。
 * 点数表早引きは出題の形が違う（手牌を持たない）ため、盤面が自分で組む。
 *
 * @param userAnswer - ユーザーの回答。時間切れで答えられなかった問題は undefined
 */
export function toScoreQuestionResult(
  question: ScoreQuestion,
  userAnswer: ScoreTableAnswer | undefined,
): ScoreQuestionResult {
  const correctAnswer = paymentToScoreTableAnswer(question.answer.payment);
  return {
    isOya: isOya(question.jikaze),
    isTsumo: question.isTsumo,
    han: question.answer.han,
    fu: question.answer.fu,
    correctAnswer,
    userAnswer,
    outcome: toAnswerOutcome(
      userAnswer && judgeScoreTableAnswer(userAnswer, correctAnswer),
    ),
    // 「26翻 → 役満」のような役満止まりの注記に使う
    yakumanMultiplier: question.answer.yakumanMultiplier,
    // 結果ページで出題内容（手牌・ドラ）を再表示するために保存する
    question: toScoreQuestionSnapshot(question),
  };
}

/**
 * 値が ScoreQuestionSnapshot として妥当か検証するスキーマ
 * 出題スナップショットスキーマ
 *
 * MPSZ として解釈できるかまでは見ない（表示時のパースが失敗したら
 * 手牌の再表示だけを諦める）。ここでは形だけを確かめる。
 *
 * 裏ドラ表示牌はリーチしている問題だけが、符の内訳は 5 翻未満の問題だけが
 * 持つため任意フィールドとして見る。
 */
export const scoreQuestionSnapshotSchema: z.ZodType<ScoreQuestionSnapshot> =
  z.object({
    ...questionTilesSnapshotSchema.shape,
    doraMarkers: z.array(z.string()),
    isRiichi: z.boolean(),
    uraDoraMarkers: z.array(z.string()).optional(),
    yakuDetails: z.array(yakuDetailSchema),
    fuDetails: z.array(fuDetailSchema).optional(),
    ruleConfig: ruleConfigSchema,
    sanma: sanmaSceneSchema.optional(),
    sanmaTsumoTotals: z
      .object({ total: z.number(), yonmaTotal: z.number() })
      .optional(),
  });

/**
 * sessionStorage から取得した値が ScoreQuestionResult として妥当か検証する
 * 問題結果バリデーション
 *
 * 符は満貫以上の問題で、回答は時間切れの問題で、出題スナップショットと
 * 役満単位は点数表早引きの結果で省略されるため、いずれも任意フィールド
 * として見る。
 */
const questionResultSchema: z.ZodType<ScoreQuestionResult> = z.object({
  isOya: z.boolean(),
  isTsumo: z.boolean(),
  han: z.number(),
  fu: z.number().optional(),
  correctAnswer: scoreTableAnswerSchema,
  userAnswer: scoreTableAnswerSchema.optional(),
  outcome: answerOutcomeSchema,
  yakumanMultiplier: z.number().optional(),
  question: scoreQuestionSnapshotSchema.optional(),
});

/**
 * sessionStorage から問題結果を安全にパースする
 * 問題結果パース
 */
export const parseQuestionResults: (
  stored: unknown,
) => readonly ScoreQuestionResult[] =
  createSessionStorageParser(questionResultSchema);

/**
 * 保存された出題スナップショットから手牌表示用のデータを復元する
 * 出題復元
 *
 * MPSZ のパースに失敗した場合は undefined を返し、手牌の再表示だけを諦める
 * （正誤と回答の比較はスナップショットに依存しないため表示できる）。
 *
 * ツモ・ロンの別を引数で受け取るのは、練習によって置き場所が違うため
 * （点数系は結果の直下、翻数即答はスナップショットの中）。
 */
export function restoreScoreQuestion(
  snapshot: ScoreQuestionSnapshot,
  isTsumo: boolean,
): ScoreQuestionDisplayData | undefined {
  const tiles = parseQuestionTiles(snapshot);
  if (!tiles) return undefined;

  return {
    ...tiles,
    isTsumo,
    doraMarkers: parseMarkers(snapshot.doraMarkers) ?? [],
    isRiichi: snapshot.isRiichi,
    uraDoraMarkers: parseMarkers(snapshot.uraDoraMarkers),
    ruleConfig: snapshot.ruleConfig,
    ...(snapshot.sanma === undefined ? {} : { sanma: snapshot.sanma }),
  };
}

/**
 * 保存された結果から、手牌パターンの判定に渡す問題を復元する
 * 手牌パターン判定入力の復元
 *
 * 出題を持たない結果（点数表早引き）と、牌を読めなかった結果では undefined。
 * 符の内訳は 5 翻未満の問題だけが保存しているので、5 翻以上の食い平和形は
 * 振り返りでは判定されない（符が点数に効かない手なので注意書きも要らない）。
 */
export function restoreAgariTehaiPatternQuestion(
  result: ScoreQuestionResult,
): AgariTehaiPatternQuestion | undefined {
  const snapshot = result.question;
  const question = snapshot && restoreScoreQuestion(snapshot, result.isTsumo);
  if (!snapshot || !question) return undefined;
  return {
    ...question,
    fuDetails: snapshot.fuDetails,
    answer: { yakumanMultiplier: result.yakumanMultiplier ?? 0 },
  };
}

/**
 * 点数の問題別一覧の見出し（「子・ロン・30符・2翻」）
 * 点数問題見出し
 *
 * 符と翻の順は表示設定に従う（出題文と同じ）。満貫以上の問題は符を
 * 持たないため、`orderFuHan` が符を省く。
 *
 * 区切りは辞書の `summarySeparator`（日本語は「・」で従来と同じ文字列、英語は
 * 「, 」）。区切りを関数に書くと英語のページに全角の中黒が残る。
 *
 * @param t - `oya` / `ko` / `tsumo` / `ron` / `fu` / `han` / `summarySeparator`
 *   キーを持つ翻訳関数（点数系の練習・試験の名前空間）
 * @param fuHanOrder - 符と翻の表示順の設定
 */
export function scoreResultSummary(
  result: ScoreQuestionResult,
  t: (key: string, values?: Record<string, number>) => string,
  fuHanOrder: FuHanOrder,
): string {
  return [
    result.isOya ? t("oya") : t("ko"),
    result.isTsumo ? t("tsumo") : t("ron"),
    ...orderFuHan(fuHanOrder, {
      fu: result.fu === undefined ? undefined : t("fu", { count: result.fu }),
      han: t("han", { count: result.han }),
    }),
  ].join(t("summarySeparator"));
}
