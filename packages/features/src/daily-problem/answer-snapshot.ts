import { z } from "zod";
import { ScoreLevel } from "@mahjong-scoring/core/core/constants";
import { MACHI_TYPES } from "@mahjong-scoring/core/score/machi-fu";
import {
  isScoreYakuId,
  type ScoreYakuId,
} from "@mahjong-scoring/core/core/yaku-names";

const count = z.number().int().nonnegative().max(2147483647);
const amount = count.positive();
const wind = z.literal([27, 28, 29, 30]);

/**
 * 選出時の正解と属性の保存形式。将来もvごとの読み方を残す。
 *
 * 三麻の問題だけが持つ項目（`koPayerCount`・`nukiDoraHan`）は省略可能にして v 1 の
 * まま足す。四麻のスナップショットの形は変わらず、保存済みの行もそのまま読める。
 */
export const dailyAnswerSnapshotSchema = z.strictObject({
  v: z.literal(1),
  scoringVersion: count.positive().max(32767),
  revision: z.string().min(1).max(256).nullable(),
  answer: z.strictObject({
    han: amount,
    fu: count,
    scoreLevel: z.enum(ScoreLevel),
    yakumanMultiplier: count,
    payment: z.discriminatedUnion("type", [
      z.strictObject({ type: z.literal("ron"), amount }),
      z.strictObject({
        type: z.literal("oyaTsumo"),
        amount,
        /** ツモで払う子の人数。三麻のツモだけが持つ（四麻の支払いには無い） */
        koPayerCount: z.literal([2, 3]).optional(),
      }),
      z.strictObject({
        type: z.literal("koTsumo"),
        amount: z.tuple([amount, amount]),
        koPayerCount: z.literal([1, 2]).optional(),
      }),
    ]),
    yaku: z
      .array(
        z.strictObject({
          id: z.custom<ScoreYakuId>(isScoreYakuId),
          han: amount,
        }),
      )
      .max(47),
    doraHan: count,
    uraDoraHan: count,
    /** 抜きドラの翻。三麻の問題だけが持つ（0 翻でも持つ） */
    nukiDoraHan: count.optional(),
  }),
  facets: z.strictObject({
    isTsumo: z.boolean(),
    isOya: z.boolean(),
    isMenzen: z.boolean(),
    isRiichi: z.boolean(),
    kanCount: count.max(4),
    jikaze: wind,
    bakaze: wind,
    agariHai: count.max(33),
    machi: z.enum(MACHI_TYPES).nullable(),
  }),
});

/** 選出時の情報。受付時の判定ではなく、選出時分類の正本として保持する。 */
export type DailyAnswerSnapshot = z.infer<typeof dailyAnswerSnapshotSchema>;
