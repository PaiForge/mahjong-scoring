import {
  isMobileApiErrorCode,
  type MobileApiErrorCode,
} from "@mahjong-scoring/features/account/mobile-api";

import { readJson } from "./read-json";

/**
 * API 呼び出しの失敗
 *
 * - `network` — 応答が得られなかった
 * - `userChanged` — 送る前に、指定したユーザーのログインではなくなっていた（送っていない）
 * - `serverError` — サーバー側の一時的な失敗（503 を除く 5xx）。同じ要求を送り直してよい。
 *   応答を丸めたとき（{@link apiFailureOf}）だけ返り、`callMobileApi` は返さない
 */
export type ApiFailure =
  MobileApiErrorCode | "network" | "userChanged" | "serverError" | "unknown";

/** 失敗の応答の `error` を読む。形が違えば undefined */
export async function errorOf(response: Response): Promise<unknown> {
  const body = await readJson(response);
  return typeof body === "object" && body !== null && "error" in body
    ? body.error
    : undefined;
}

/**
 * 失敗の応答を {@link ApiFailure} に丸める
 * アプリAPI失敗の丸め（共通）
 *
 * 本文の `error` が共通の理由ならその理由。そうでない 5xx（503 を除く）は
 * `serverError`、それ以外は `unknown`。503 はサーバーが届かない先を理由に
 * 付けて返す（`authUnavailable`・Apple に届かない等）ので理由で丸め、理由の
 * 読めない 503 は `unknown` に残す（記録の再送を入れたときからの扱い）。
 *
 * API ごとの丸め（`domainFailureOf`・マイページ・ランキング等）はどれも最後に
 * これを通るので、500 の扱いは API によらず同じになる。
 */
export async function apiFailureOf(response: Response): Promise<ApiFailure> {
  const error = await errorOf(response);
  if (isMobileApiErrorCode(error)) return error;
  return response.status >= 500 && response.status !== 503
    ? "serverError"
    : "unknown";
}
