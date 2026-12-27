import type { NextResponse } from "next/server";

import { jsonPrivate, noContentPrivate } from "../api-response";
import { logExternalError } from "../log-error";

/**
 * アプリ向け API の CORS ヘッダ
 *
 * @design origin を絞らない
 *
 * ネイティブの fetch は CORS を見ないが、画面確認用の Expo の web 版
 * （localhost:8081）はブラウザから別 origin を叩き、`Authorization` ヘッダを
 * 付けるのでプリフライトも飛ぶ（アプリの版を知らせる `X-App-*` も同じ）。この API は cookie を読まず
 * （`Access-Control-Allow-Credentials` も付けない）、トークンを持つ者しか
 * 本人として振る舞えないので、どの origin から読まれても渡せるものは増えない。
 */
const MOBILE_CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "Authorization, Content-Type, X-App-Version, X-App-Platform",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
} as const;

/**
 * アプリ向け API の JSON 応答
 * アプリAPI応答
 *
 * 閲覧者に紐づく応答なので共有キャッシュに乗せない（{@link jsonPrivate}）。
 * エラー応答もここを通す — CORS ヘッダが無いと、Expo の web 版では
 * 401 や 429 がネットワークエラーに化けて理由が読めない。
 */
export function mobileJson<T>(body: T, init?: ResponseInit): NextResponse {
  const headers = new Headers(init?.headers);
  for (const [name, value] of Object.entries(MOBILE_CORS_HEADERS)) {
    headers.set(name, value);
  }
  return jsonPrivate(body, { ...init, headers });
}

/**
 * 本文なしの 204（記録を受け取っただけの要求への応答）
 * アプリAPI本文なし応答
 *
 * {@link mobileJson} と同じ CORS ヘッダを付ける（Expo の web 版で応答を読めるように
 * するため）。
 */
export function mobileNoContent(): Response {
  return noContentPrivate({ headers: MOBILE_CORS_HEADERS });
}

/**
 * DB 等の失敗を記録して 500 `serverError` を返す
 * アプリAPIサーバーエラー応答
 *
 * アプリは同じ要求を送り直してよい。引数は {@link logExternalError} と同じ。
 */
export function mobileServerError(
  where: string,
  message: string,
  error: unknown,
): NextResponse {
  logExternalError(where, message, error);
  return mobileServerErrorLogged();
}

/**
 * 呼び出し先が失敗を記録済みのときの 500 `serverError`（ここではログを出さない）
 * アプリAPIサーバーエラー応答（記録済み）
 *
 * 応答は {@link mobileServerError} と同じ。失敗の理由を Result で返す本体が自分で
 * 記録する場合に使う（問題の保存 `archivePracticeProblem` は、Drizzle の例外が SQL の
 * パラメータを含むのでエラーコードだけを記録する）。入口で {@link mobileServerError} を
 * 呼ぶとログが二重になり、記録すべき例外も手元に無い。
 */
export function mobileServerErrorLogged(): NextResponse {
  return mobileJson({ error: "serverError" }, { status: 500 });
}

/**
 * ユーザー名を決める前の要求への応答（409 `usernameRequired`）
 * ユーザー名未設定応答
 *
 * マイページ・マイレコード・通知・ランキングの設定・プラン・回数制限は
 * ユーザー名を決めた人のもの（web はこの段階で開かせず、ユーザー名の設定へ送る）。
 * 理由の文字列はどの API の契約（`MOBILE_MYPAGE_ERROR_CODES`・
 * `MOBILE_PLAN_ERROR_CODES`）でも同じで、アプリは同じ扱いをする。
 */
export function mobileUsernameRequired(): NextResponse {
  return mobileJson<{ error: "usernameRequired" }>(
    { error: "usernameRequired" },
    { status: 409 },
  );
}

/**
 * 認証を通った後に退会が受け付けられたときの 403 `deleted`
 * アプリAPI退会済み応答
 *
 * 入口で弾いたとき（`authorizeMobileRequest`）と同じ答え。401 にしないのは、
 * アプリの「古いトークンなら更新して送り直す」に回ってしまうため。
 */
export function mobileDeleted(): NextResponse {
  return mobileJson({ error: "deleted" }, { status: 403 });
}

/**
 * 回数の上限を超えた要求への 429 `rateLimited`
 * アプリAPIレート制限応答
 */
export function mobileRateLimited(): NextResponse {
  return mobileJson({ error: "rateLimited" }, { status: 429 });
}

/**
 * 本文の形が違う要求への 400 `invalidRequest`
 * アプリAPI不正要求応答
 */
export function mobileInvalidRequest(): NextResponse {
  return mobileJson({ error: "invalidRequest" }, { status: 400 });
}

/**
 * プリフライト（OPTIONS）への応答
 * アプリAPIプリフライト応答
 *
 * アプリ向けの各 Route Handler は `export const OPTIONS = mobilePreflight;` で公開する。
 */
export function mobilePreflight(): Response {
  return new Response(null, { status: 204, headers: MOBILE_CORS_HEADERS });
}
