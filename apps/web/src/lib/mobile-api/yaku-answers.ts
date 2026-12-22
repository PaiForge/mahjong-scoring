import "server-only";

import type { YakuAnswerSummary } from "@mahjong-scoring/features/yaku-weakness/analysis";

import { readJsonBody } from "../request-body";
import {
  clearYakuAnswers,
  getYakuAnswerSummary,
  recordYakuAnswer,
  YAKU_ANSWER_BODY_MAX_BYTES,
} from "../yaku-answers/store";

import { authorizeMobileProfileRequest } from "./auth";
import { mobilePlatformOf } from "./platform";
import {
  mobileInvalidRequest,
  mobileJson,
  mobilePreflight,
  mobileServerError,
  mobileServerErrorLogged,
} from "./response";

/**
 * 役の解答を記録する（アプリ向け。POST）
 * 役の解答記録API（アプリ向け）
 *
 * web の `POST /api/yaku-answers` と同じ本体（`recordYakuAnswer`）を呼ぶ。枠のキーも同じ。
 * ユーザー名を決めた利用者だけ記録する。
 * 由来は要求の `X-App-Platform`（申告。由来の記録以外には使わない）。
 */
export async function handleRecordYakuAnswer(
  request: Request,
): Promise<Response> {
  const auth = await authorizeMobileProfileRequest(request, "recordYakuAnswer");
  if (!auth.ok) return auth.response;
  const body = await readJsonBody(request, YAKU_ANSWER_BODY_MAX_BYTES);
  const result = await recordYakuAnswer(
    auth.user.id,
    body,
    mobilePlatformOf(request),
  );
  if (!result.ok) {
    return result.error === "invalid"
      ? mobileInvalidRequest()
      : mobileServerErrorLogged();
  }
  return mobileNoContent();
}

/**
 * 本人の記録の集計を返す（アプリ向け。GET）
 * 役の解答集計API（アプリ向け）
 *
 * 応答は features の `YakuAnswerSummary`（役ごとの回数）。苦手の判定は端末が同じ関数
 * （`analyzeYakuWeakness`）で行う。返すのは要求した本人の記録だけ。
 */
export async function handleReadYakuAnswers(
  request: Request,
): Promise<Response> {
  const auth = await authorizeMobileProfileRequest(
    request,
    "readMobileYakuAnswers",
  );
  if (!auth.ok) return auth.response;
  try {
    return mobileJson<YakuAnswerSummary>(
      await getYakuAnswerSummary(auth.user.id),
    );
  } catch (error) {
    return mobileServerError(
      "readMobileYakuAnswers",
      "役の解答の集計の取得に失敗",
      error,
    );
  }
}

/**
 * 本人の記録をすべて消す（アプリ向け。POST `/yaku-answers/clear`）
 * 役の解答記録の全消去API（アプリ向け）
 *
 * DELETE にしないのは、アプリ向け API が許すメソッド（プリフライトの応答）が GET と POST
 * だけのため（画面確認用の web 版から呼べなくなる）。
 */
export async function handleClearYakuAnswers(
  request: Request,
): Promise<Response> {
  const auth = await authorizeMobileProfileRequest(request, "clearYakuAnswers");
  if (!auth.ok) return auth.response;
  try {
    await clearYakuAnswers(auth.user.id);
    return mobileNoContent();
  } catch (error) {
    return mobileServerError(
      "clearYakuAnswers",
      "役の解答の記録の消去に失敗",
      error,
    );
  }
}

/** 本文なしの 204（アプリ向け。CORS ヘッダはプリフライトと同じ組） */
function mobileNoContent(): Response {
  const headers = new Headers(mobilePreflight().headers);
  headers.set("Cache-Control", "private, no-store");
  return new Response(null, { status: 204, headers });
}
