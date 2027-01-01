import {
  ARCHIVE_KINDS,
  TABLE_FORMATS,
  type ProblemDraft,
} from "@mahjong-scoring/core";
import { z } from "zod";

import { CURATED_PROBLEM_NOTE_MAX_LENGTH } from "@/lib/curated-problems/note";

/**
 * 牌の欄の文字数の上限
 *
 * 最も長い手牌（4 つの加槓と単騎）でも 40 文字に届かない。貼り付けた空白の分を見込む。
 */
export const PROBLEM_DRAFT_TEXT_MAX_LENGTH = 100;

const tileText = z.string().max(PROBLEM_DRAFT_TEXT_MAX_LENGTH);

/** メモ（前後の空白を除く） */
export const curatedProblemNoteSchema = z
  .string()
  .trim()
  .max(CURATED_PROBLEM_NOTE_MAX_LENGTH);

/**
 * 問題の作成の入力（下書きとメモ）の形
 * 問題作成入力
 *
 * 見るのは型と長さだけ。牌として読めるか・盤面として成り立つかは core の
 * `parseProblemDraft` が見る。
 */
export const curatedProblemInputSchema = z.object({
  draft: z.object({
    kind: z.enum(ARCHIVE_KINDS),
    tableFormat: z.enum(TABLE_FORMATS),
    hand: tileText,
    agariHai: tileText,
    isTsumo: z.boolean(),
    jikaze: z.number().int(),
    bakaze: z.number().int(),
    doraMarkers: tileText,
    isRiichi: z.boolean(),
    uraDoraMarkers: tileText,
    nukiPeiCount: z.number().int(),
  }) satisfies z.ZodType<ProblemDraft>,
  note: curatedProblemNoteSchema,
});

/** 問題の作成の入力 */
export type CuratedProblemInput = z.infer<typeof curatedProblemInputSchema>;
