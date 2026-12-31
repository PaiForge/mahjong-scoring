import { z } from "zod";
import type { QuestionTilesSnapshot } from "./parse-question-tiles";

import {
  FU_MACHI_KEYS,
  FuroType,
  JANTOU_FU_REASON_KEYS,
  MentsuType,
  SANMA_RULE_IDS,
  Tacha,
  isHaiKindId,
} from "@mahjong-scoring/core";
import type {
  FuDetail,
  FuReasonSpec,
  Furo,
  HaiKindId,
  RuleConfig,
  SanmaScene,
  ScoreTableAnswer,
  YakuDetail,
} from "@mahjong-scoring/core";

/**
 * 結果データの検証スキーマ（練習共通の部品）
 * 結果スキーマ部品
 *
 * sessionStorage から復元した値は型が保証されないため、結果ページで使う前に
 * 形を検証する。各練習の結果型に現れるドメインの部品をここに集める。
 *
 * どのスキーマも `z.ZodType<ドメイン型>` を注釈すること。これがこのモジュール
 * の要点で、注釈があるとドメイン型にフィールドが増えたときスキーマ側が
 * コンパイルエラーになる。注釈が無いと型と検証が黙ってずれる（実際、以前の
 * 手書きの検証は回答の `type` だけを見て `score` や `all` を見ていなかった）。
 *
 * 値の意味までは見ない。MPSZ として解釈できるか、符が実際に取りうる数かは
 * ここでは確かめず、表示時に失敗したらその表示だけを諦める。
 */

/**
 * 採点に使ったルール設定
 *
 * ライブラリの `RuleConfig` はすべて任意項目。結果ページで面子分解の候補を
 * 正解と同じ設定で評価するために保存する。
 */
export const ruleConfigSchema: z.ZodType<RuleConfig> = z.object({
  doubleWindJantouFu: z.literal([2, 4]).optional(),
  kiriageMangan: z.boolean().optional(),
  suuankouTanki: z.boolean().optional(),
  daisuushii: z.boolean().optional(),
  kokushiMusouJuusanmen: z.boolean().optional(),
  junseiChuurenPoutou: z.boolean().optional(),
  fukugouYakuman: z.boolean().optional(),
  // 三麻の問題だけが持つ。`z.object` は知らない項目を落とすので、書かないと
  // 復元した問題の面子分解が四麻のドラの送りで評価される
  tsumoPayment: z.literal(["yonma", "sanmaTsumoZon", "sanmaSeppan"]).optional(),
  manzuDoraCycle: z.literal(["all", "routou"]).optional(),
});

/** 三麻の局面（三麻のルールの名前と、抜いた北の枚数） */
export const sanmaSceneSchema: z.ZodType<SanmaScene> = z.object({
  rule: z.enum(SANMA_RULE_IDS),
  nukiPeiCount: z.literal([0, 1, 2, 3, 4]),
});

/** 牌種ID（0〜33） */
export const haiKindIdSchema: z.ZodType<HaiKindId> = z.custom<HaiKindId>(
  (value) => typeof value === "number" && isHaiKindId(value),
);

/**
 * 副露の種別・出所・鳴いた牌
 *
 * 鳴いた牌（加槓では加槓牌も）は必須。持たない値はここで弾かれ、その要素
 * ごと捨てられる。チーの出所は上家に限る（`Furo` の型と同じ）。
 */
export const furoSchema: z.ZodType<Furo> = z.discriminatedUnion("type", [
  z.object({
    type: z.literal(FuroType.Chi),
    from: z.literal(Tacha.Kamicha),
    nakiHai: haiKindIdSchema,
  }),
  z.object({
    type: z.literal(FuroType.Pon),
    from: z.enum(Tacha),
    nakiHai: haiKindIdSchema,
  }),
  z.object({
    type: z.literal(FuroType.Daiminkan),
    from: z.enum(Tacha),
    nakiHai: haiKindIdSchema,
  }),
  z.object({
    type: z.literal(FuroType.Kakan),
    from: z.enum(Tacha),
    nakiHai: haiKindIdSchema,
    kakanHai: haiKindIdSchema,
  }),
]);

/**
 * 完成面子の種別
 *
 * 未完成面子（対子・塔子）は和了形の一部として出題されないため通さない。
 */
export const completedMentsuTypeSchema = z.literal([
  MentsuType.Shuntsu,
  MentsuType.Koutsu,
  MentsuType.Kantsu,
]);

/**
 * 符の理由の構造
 *
 * 英語の結果ページが内訳の理由を辞書で描くために、sessionStorage を経ても
 * 残す（`z.object` は知らない項目を落とすので、ここに書かないと消える）。
 */
export const fuReasonSpecSchema: z.ZodType<FuReasonSpec> = z.discriminatedUnion(
  "kind",
  [
    z.object({ kind: z.literal("futei") }),
    z.object({ kind: z.literal("chiitoitsu") }),
    z.object({ kind: z.literal("pinfuTsumo") }),
    z.object({ kind: z.literal("tsumo") }),
    z.object({ kind: z.literal("menzenRon") }),
    z.object({
      kind: z.literal("mentsu"),
      yaochu: z.boolean(),
      open: z.boolean(),
      kantsu: z.boolean(),
    }),
    z.object({
      kind: z.literal("jantou"),
      reasons: z.array(z.enum(JANTOU_FU_REASON_KEYS)),
    }),
    z.object({
      kind: z.literal("machi"),
      machi: z.enum(FU_MACHI_KEYS),
    }),
    z.object({ kind: z.literal("kuiPinfu") }),
  ],
);

/**
 * 符の内訳 1 件
 *
 * `spec` は省略可能。構造を足す前に保存された内訳（`reason` と `fu` だけ）も
 * 読み、その行は日本語の `reason` をそのまま描く（`fuReasonLabel`）。
 */
export const fuDetailSchema: z.ZodType<FuDetail> = z.object({
  reason: z.string(),
  fu: z.number(),
  spec: fuReasonSpecSchema.optional(),
});

/**
 * 1 問の顛末
 * 回答の顛末
 *
 * 正解・不正解に「時間切れ」を加えた 3 値。時間切れは、出題されたまま
 * 答える前に制限時間が来た問題で、チャレンジの最後の 1 問がこれになる
 * （ミス上限で終わったときは直前に答えた問題で終わるので出ない）。
 *
 * 不正解とは別の値にするのは、解けなかったことと間違えたことが違うため。
 * 結果ページの問題別一覧は時間切れの問題も答えを見せるが、正誤の色も
 * 記号も付けず、正解数・不正解数にも数えない（チャレンジの成績は答えた
 * 問題だけで決まる）。
 */
export const AnswerOutcome = {
  Correct: "correct",
  Incorrect: "incorrect",
  TimeUp: "timeUp",
} as const;
export type AnswerOutcome = (typeof AnswerOutcome)[keyof typeof AnswerOutcome];

/**
 * 答えた問題の正誤
 * 正誤
 *
 * 顛末から時間切れを除いた 2 値。正誤の記号・色・触覚のように、答えた
 * 問題にだけ付くものがこれを受け取る。
 */
export type JudgementVerdict = Exclude<
  AnswerOutcome,
  typeof AnswerOutcome.TimeUp
>;

/** 回答の顛末のスキーマ */
export const answerOutcomeSchema: z.ZodType<AnswerOutcome> =
  z.enum(AnswerOutcome);

/**
 * 正誤の判定から顛末を決める
 * 顛末判定
 *
 * 回答が無い（時間切れ）ときは正誤を判定せず `TimeUp` になる。
 *
 * @param isCorrect - 回答が正解だったか。回答が無ければ undefined
 */
export function toAnswerOutcome(isCorrect: boolean | undefined): AnswerOutcome {
  if (isCorrect === undefined) return AnswerOutcome.TimeUp;
  return isCorrect ? AnswerOutcome.Correct : AnswerOutcome.Incorrect;
}

/**
 * 数値の回答（符・翻数）を正解と比べて顛末を決める
 * 数値回答顛末判定
 *
 * 回答が無い（時間切れ）ときは比べずに `TimeUp` になる。
 *
 * @param userAnswer - ユーザーが選んだ値。時間切れで答えられなかった問題は undefined
 * @param correctAnswer - 正解の値
 */
export function toNumericAnswerOutcome(
  userAnswer: number | undefined,
  correctAnswer: number,
): AnswerOutcome {
  return toAnswerOutcome(
    userAnswer === undefined ? undefined : userAnswer === correctAnswer,
  );
}

/** 符を数値で回答する問題に共通する正解・回答・顛末 */
export interface FuAnswerResult {
  readonly correctFu: number;
  /** ユーザーが選んだ符。時間切れで答えられなかった問題では持たない */
  readonly userFu?: number;
  readonly outcome: AnswerOutcome;
}

/** 符を数値で回答する問題に共通する結果スキーマ */
export const fuAnswerResultSchema = z.object({
  correctFu: z.number(),
  userFu: z.number().optional(),
  outcome: answerOutcomeSchema,
}) satisfies z.ZodType<FuAnswerResult>;

/** 翻数を数値で回答する問題に共通する正解・回答・顛末 */
export interface HanAnswerResult {
  /** 正解の翻数 */
  readonly correctHan: number;
  /** ユーザーが選んだ翻数。時間切れで答えられなかった問題では持たない */
  readonly userHan?: number;
  readonly outcome: AnswerOutcome;
}

/** 翻数を数値で回答する問題に共通する結果スキーマ */
export const hanAnswerResultSchema = z.object({
  correctHan: z.number(),
  userHan: z.number().optional(),
  outcome: answerOutcomeSchema,
}) satisfies z.ZodType<HanAnswerResult>;

/** 役の内訳 1 件 */
export const yakuDetailSchema: z.ZodType<YakuDetail> = z.object({
  name: z.string(),
  han: z.number(),
});

/**
 * 点数の回答（ロン / 親ツモ / 子ツモ）
 *
 * 判別子だけでなく支払い額まで見る。判別子しか見ないと、`{ type: "ron" }`
 * だけの壊れた行が `ScoreTableAnswer` として結果ページへ流れ、点数の表示が
 * undefined になる。
 */
export const scoreTableAnswerSchema: z.ZodType<ScoreTableAnswer> =
  z.discriminatedUnion("type", [
    z.object({ type: z.literal("ron"), score: z.number() }),
    z.object({ type: z.literal("oyaTsumo"), all: z.number() }),
    z.object({
      type: z.literal("koTsumo"),
      fromKo: z.number(),
      fromOya: z.number(),
    }),
  ]);

/** 結果画面で共通に復元する牌の保存形式。 */
export const questionTilesSnapshotSchema = z.object({
  tehai: z.string(),
  agariHai: z.string(),
  bakaze: z.string(),
  jikaze: z.string(),
  sanma: sanmaSceneSchema.optional(),
}) satisfies z.ZodType<QuestionTilesSnapshot>;
