/**
 * 役の解答の記録と、苦手な役の集計の API の契約
 * 役の解答記録APIの契約
 *
 * | 操作 | web | アプリ |
 * | --- | --- | --- |
 * | 記録（POST。本文は `YakuAnswerRecord`、成功は 204） | `/api/yaku-answers` | `/api/mobile/v1/yaku-answers` |
 * | 集計（GET。応答は `YakuAnswerSummary`） | ページがサーバーで読む | `/api/mobile/v1/yaku-answers` |
 * | 全消去（POST。成功は 204） | Server Action | `/api/mobile/v1/yaku-answers/clear` |
 *
 * 記録は解答時に一度だけ送信する。未ログインは web の API が
 * 何も保存せずに 204、アプリは通信しない。記録は本人にしか返さない。
 */
import { z } from "zod";
import { isAnswerYakuId } from "@mahjong-scoring/core";
import type { YakuAnswerSummary } from "./analysis";

/** 役の解答を記録する web の API のパス（cookie 認証・Origin 検証） */
export const YAKU_ANSWERS_API_PATH = "/api/yaku-answers";

/** 役の解答の記録（POST）と集計（GET）のアプリ向け API のパス（Bearer 認証） */
export const MOBILE_YAKU_ANSWERS_API_PATH = "/api/mobile/v1/yaku-answers";

/** 本人の記録をすべて消すアプリ向け API のパス（POST。Bearer 認証） */
export const MOBILE_YAKU_ANSWERS_CLEAR_API_PATH = `${MOBILE_YAKU_ANSWERS_API_PATH}/clear`;

const count = z.number().int().min(0);
const summarySchema = z.object({
  answers: count,
  yakuhai: z
    .object({ expected: count, missed: count, wrong: count })
    .optional(),
  yaku: z.array(
    z.object({
      id: z.string(),
      expected: count,
      missed: count,
      wrong: count,
    }),
  ),
});

/**
 * 集計の応答を検証する（形が違えば undefined）
 * 役の解答集計の検証
 *
 * この版が知らない役 ID の行は落とす（新しいサーバーが役を足しても、古いアプリが
 * 応答ごと捨てない）。
 */
export function parseYakuAnswerSummary(
  value: unknown,
): YakuAnswerSummary | undefined {
  const parsed = summarySchema.safeParse(value);
  if (!parsed.success) return undefined;
  return {
    answers: parsed.data.answers,
    ...(parsed.data.yakuhai && { yakuhai: parsed.data.yakuhai }),
    yaku: parsed.data.yaku.flatMap(({ id, ...counts }) =>
      isAnswerYakuId(id) ? [{ id, ...counts }] : [],
    ),
  };
}
