import type { YakuAnswerSummary } from "@mahjong-scoring/features/yaku-weakness/analysis";
import {
  MOBILE_YAKU_ANSWERS_API_PATH,
  MOBILE_YAKU_ANSWERS_CLEAR_API_PATH,
  parseYakuAnswerSummary,
} from "@mahjong-scoring/features/yaku-weakness/mobile-api";

import { waitForYakuAnswers } from "../practice/endless/yaku-answer-record";
import { callMobileApi, type ApiFailure } from "../auth/api-client";
import { readMobileApi } from "../auth/request-mobile-api";

import {
  mypageFailureOf,
  type MypageApiFailure,
  type MypageApiResult,
} from "./mypage-api";

/**
 * 本人の役の解答の集計を読む（「苦手な役」の材料）
 * 役の解答集計の取得
 *
 * 苦手の判定は端末が web と同じ関数（features の `analyzeYakuWeakness`）で行う。
 */
export function fetchYakuAnswerSummary(
  userId: string,
): Promise<MypageApiResult<YakuAnswerSummary>> {
  return readMobileApi(
    MOBILE_YAKU_ANSWERS_API_PATH,
    { asUser: userId },
    parseYakuAnswerSummary,
    mypageFailureOf,
  );
}

/**
 * 本人の役の解答の記録をすべて消す
 * 役の解答記録の全消去
 */
export async function clearYakuAnswers(
  userId: string,
): Promise<
  { readonly success: true } | { readonly error: MypageApiFailure | ApiFailure }
> {
  await waitForYakuAnswers();
  const response = await callMobileApi(MOBILE_YAKU_ANSWERS_CLEAR_API_PATH, {
    method: "POST",
    asUser: userId,
  });
  if (typeof response === "string") return { error: response };
  if (!response.ok) return { error: await mypageFailureOf(response) };
  return { success: true };
}
