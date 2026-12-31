import { z } from "zod";
import {
  isAnswerYakuId,
  type ScoreYakuId,
} from "@mahjong-scoring/core/core/yaku-names";
import {
  DEFAULT_TABLE_FORMAT,
  SANMA_RULE_IDS,
  tableFormatOf,
  type TableFormat,
} from "@mahjong-scoring/core/rules/sanma";
import type { RuleSettings } from "@mahjong-scoring/core/rules/settings";
import { KO_TSUMO_INPUT_MODES } from "../settings/ko-tsumo-input";
import { SCORE_INPUT_MODES } from "../settings/score-input";

const positiveInteger = z.number().int().positive().max(2147483647);

/** 解答時のルール設定。欠損を既定値で補わない。 */
export const answerRuleSettingsSchema: z.ZodType<RuleSettings> = z.strictObject(
  {
    renfonpaiAs4Fu: z.boolean(),
    kiriageMangan: z.boolean(),
    suuankouTankiDouble: z.boolean(),
    daisuushiiDouble: z.boolean(),
    kokushiJuusanmenDouble: z.boolean(),
    junseiChuurenDouble: z.boolean(),
    fukugouYakuman: z.boolean(),
  },
);

/** 回答モード。符の必須性は正解でなくフォームにも依存するため入口では強制しない。 */
export const dailyAnswerModeSchema = z.strictObject({
  requireYaku: z.boolean(),
  requireHanFu: z.boolean(),
  exactHan: z.boolean(),
  requireFuForMangan: z.boolean(),
});

/** 入力した解答。誤答も保存するため、正解の数値・符の有無との一致は検証しない。 */
export const submittedDailyAnswerSchema = z.strictObject({
  han: positiveInteger.optional(),
  fu: positiveInteger.optional(),
  score: positiveInteger.optional(),
  scoreFromKo: positiveInteger.optional(),
  scoreFromOya: positiveInteger.optional(),
  yaku: z.array(z.custom<ScoreYakuId>(isAnswerYakuId)).max(47),
});

/**
 * 解答時に固定する端末情報。buildを再送時のヘッダーで上書きしない。
 *
 * `sanmaRule` は三麻の問題を組み立てたルールで、三麻の解答だけが持つ。三麻では
 * `ruleSettings`（四麻のルール設定）は採点に効かないが、端末の状態として残す。
 *
 * 三麻を知らない版のサーバーは余分な項目を拒む（`strictObject`）ので、三麻の解答が
 * 届いても `invalidDetail` になり、四麻の本日の問題への解答としては残らない。
 */
export const dailyAnswerClientSchema = z
  .strictObject({
    scoringVersion: positiveInteger.max(32767),
    build: z.string().min(1).max(256).optional(),
    ruleSettings: answerRuleSettingsSchema,
    sanmaRule: z.enum(SANMA_RULE_IDS).optional(),
    scoreInput: z.enum(SCORE_INPUT_MODES),
    koTsumoInput: z.enum(KO_TSUMO_INPUT_MODES),
  })
  .refine(
    (value) =>
      value.scoreInput !== "tiles" || value.koTsumoInput === "combined",
    {
      message: "タイル入力では子ツモは組で回答する",
    },
  );

/** 詳細v1。わからない場合はanswerを送らない。採点不能はサーバーの受付結果。 */
export const dailyAnswerDetailSchema = z.discriminatedUnion("outcome", [
  z.strictObject({
    v: z.literal(1),
    outcome: z.literal("answered"),
    mode: dailyAnswerModeSchema,
    answer: submittedDailyAnswerSchema,
    client: dailyAnswerClientSchema,
  }),
  z.strictObject({
    v: z.literal(1),
    outcome: z.literal("gaveUp"),
    mode: dailyAnswerModeSchema,
    client: dailyAnswerClientSchema,
  }),
]);

/** 永続化する解答の中身。 */
export type SubmittedDailyAnswer = z.infer<typeof submittedDailyAnswerSchema>;
/** 解答時の端末条件。 */
export type DailyAnswerClient = z.infer<typeof dailyAnswerClientSchema>;
/** 送信・端末の再送待ちに保存する詳細。 */
export type DailyAnswerDetail = z.infer<typeof dailyAnswerDetailSchema>;

/** 詳細の検証結果。未対応版を旧形式に縮退させない。 */
export type ParsedDailyAnswerDetail =
  | { readonly kind: "legacy" }
  | { readonly kind: "valid"; readonly detail: DailyAnswerDetail }
  | { readonly kind: "unsupportedDetail" }
  | { readonly kind: "invalidDetail" };

/**
 * detailだけを検証する。省略だけが旧形式。未対応版は同じ内容で再送できる。
 *
 * 三麻の解答は必ず詳細を持つ（詳細を送らない版は三麻の本日の問題を知らない）ので、
 * 三麻では省略を旧形式とせず `invalidDetail` にする。どの形式の問題への解答かと、
 * 詳細が持つ三麻のルールの有無が食い違うときも `invalidDetail`。
 *
 * @param value - 届いた詳細（信頼しない値）
 * @param tableFormat - どの形式の本日の問題への解答か
 */
export function parseDailyAnswerDetail(
  value: unknown,
  tableFormat: TableFormat = DEFAULT_TABLE_FORMAT,
): ParsedDailyAnswerDetail {
  if (value === undefined)
    return { kind: tableFormat === "yonma" ? "legacy" : "invalidDetail" };
  const version = z.object({ v: positiveInteger }).safeParse(value);
  if (!version.success) return { kind: "invalidDetail" };
  if (version.data.v !== 1) return { kind: "unsupportedDetail" };
  const parsed = dailyAnswerDetailSchema.safeParse(value);
  return parsed.success &&
    tableFormatOf(parsed.data.client.sanmaRule) === tableFormat
    ? { kind: "valid", detail: parsed.data }
    : { kind: "invalidDetail" };
}
