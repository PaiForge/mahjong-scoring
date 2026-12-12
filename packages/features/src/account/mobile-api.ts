import { z } from "zod";

import type { AccountDeletionStatus } from "./deletion-status";
import { createCodeGuard, parseWithSchema } from "../mobile-api-parse";

/**
 * アプリ向け API のパスの接頭辞（サイトの origin からの相対）
 * アプリAPI接頭辞
 *
 * 版を URL に持つのは、配布済みのアプリを強制的に更新できないため。
 * 応答の形を壊す変更は `v2` を足して並べ、古い版のアプリが読む `v1` を
 * 使われなくなるまで残す。
 */
const MOBILE_API_PREFIX = "/api/mobile/v1";

/**
 * ログイン中のアカウントの状態を返す API のパス
 * アカウント状態APIパス
 */
export const MOBILE_ME_API_PATH = `${MOBILE_API_PREFIX}/me`;

/**
 * ログイン中のアカウントの状態
 * アカウント状態応答
 *
 * アプリは起動時とログイン直後にこれを読み、`profile` が null なら
 * ユーザー名の設定へ送る（web の `/mypage/setup-username` と同じ段階）。
 */
export interface MobileMeResponse {
  readonly userId: string;
  /**
   * プロフィール。ユーザー名を決める前は null。`avatarUrl` はアバター画像の
   * URL（未設定なら無い。ホームのヘッダーのマイページの入口に出す）。省略可能
   * なのは、項目を足す前の版のサーバーが返す形も読むため
   */
  readonly profile: {
    readonly username: string;
    readonly avatarUrl?: string;
  } | null;
  /**
   * 現行の利用規約の版。ユーザー名の設定画面が同意と一緒に送り返す。項目を足す前のサーバーには無い
   *
   * サーバーは送り返された版が現行版と一致するときだけ同意を記録するので、画面を
   * 開いてから版が上がっても、利用者が読んでいない版への同意は残らない。
   */
  readonly termsVersion?: string;
}

const mobileMeResponseSchema = z.object({
  userId: z.string(),
  profile: z
    .object({ username: z.string(), avatarUrl: z.string().optional() })
    .nullable(),
  termsVersion: z.string().optional(),
});

/**
 * アカウント状態の応答を検証する。形が違えば undefined
 * アカウント状態応答検証
 */
export function parseMobileMeResponse(
  body: unknown,
): MobileMeResponse | undefined {
  return parseWithSchema(mobileMeResponseSchema, body);
}

/**
 * BAN の知らせを返す API のパス
 * BAN 通知APIパス
 */
export const MOBILE_BAN_API_PATH = `${MOBILE_API_PREFIX}/me/ban`;

/**
 * BAN の知らせ
 * BAN 通知応答
 *
 * アカウント状態の API が `banned`（403）を返したとき、アプリはこれを読んで
 * web の BAN のページ（`/banned`）と同じ知らせを出す。`reason` は運営が
 * BAN のときに書いた理由（無ければ null）。BAN が解けていれば `banned: false`。
 */
export type MobileBanResponse =
  | { readonly banned: false }
  | { readonly banned: true; readonly reason: string | null };

const mobileBanResponseSchema = z.union([
  z.object({ banned: z.literal(false) }),
  z.object({ banned: z.literal(true), reason: z.string().nullable() }),
]);

/**
 * BAN の知らせの応答を検証する。形が違えば undefined
 * BAN 通知応答検証
 */
export function parseMobileBanResponse(
  body: unknown,
): MobileBanResponse | undefined {
  return parseWithSchema(mobileBanResponseSchema, body);
}

/**
 * アプリ向け API が返すエラーの理由（認証と回数制限）
 *
 * - `unauthorized` — トークンが無い・無効・失効（401）。ログアウト状態へ戻す
 * - `deleted` — 退会を受け付けた（403。処理中または完了）。退会の工程は
 *   サーバーが最後まで進めるので、アプリは受け付けた旨を伝えてログイン状態を捨てる
 * - `banned` — BAN 済み（403）
 * - `rateLimited` — 回数の上限（429）
 * - `authUnavailable` — 認証サーバーに確かめられなかった（503）。トークンが
 *   無効だという意味ではないので、ログイン状態を捨てずに後で再試行する
 */
export const MOBILE_API_ERROR_CODES = [
  "unauthorized",
  "deleted",
  "banned",
  "rateLimited",
  "authUnavailable",
] as const;

/** アプリ向け API が返すエラーの理由（{@link MOBILE_API_ERROR_CODES}） */
export type MobileApiErrorCode = (typeof MOBILE_API_ERROR_CODES)[number];

/** 値がアプリ向け API のエラーの理由かを判定する型ガード */
export const isMobileApiErrorCode = createCodeGuard(MOBILE_API_ERROR_CODES);

/**
 * ユーザー名を決めてプロフィールを作る API のパス（POST）
 * ユーザー名登録APIパス
 */
export const MOBILE_USERNAME_API_PATH = `${MOBILE_API_PREFIX}/username`;

/**
 * ユーザー名登録の要求
 *
 * 表示名は受け付けない（サーバーがユーザー名を流用する）。アプリで入力するのは
 * ユーザー名だけ — 表示名は web の公開プロフィールとランキングで他の利用者に
 * 見せる自由入力なので、web のプロフィール編集だけで受け付ける。
 */
export interface MobileRegisterUsernameRequest {
  readonly username: string;
  /**
   * アプリが表示して利用者が同意した規約の版。同意の表示を持たない版のアプリは送らない
   *
   * 無い要求も同意の不足では断らない（ストアに出ている古い版のアプリが登録できなく
   * なるため。{@link MOBILE_USERNAME_ERROR_CODES} に理由を足さない）。
   */
  readonly termsVersion?: string;
}

/**
 * ユーザー名登録で弾く理由（422）。辞書の `setupUsername.validation` の
 * キーへの対応は web と共有の `usernameErrorMessageKey`（`username-error-message.ts`）が持つ
 */
export const MOBILE_USERNAME_ERROR_CODES = [
  "too_short",
  "too_long",
  "invalid_format",
  "reserved",
  "prohibited",
  "username_required",
  "username_already_set",
  "username_taken",
  // 表示名はユーザー名を流用するので、ユーザー名の検証を通れば起きない。
  // 登録の本体（web と共有）が返しうる理由として残している
  "display_name_too_long",
  "display_name_prohibited",
] as const;

/** ユーザー名登録で弾く理由（{@link MOBILE_USERNAME_ERROR_CODES}） */
export type MobileUsernameErrorCode =
  (typeof MOBILE_USERNAME_ERROR_CODES)[number];

/** 値がユーザー名登録で弾く理由かを判定する型ガード */
export const isMobileUsernameErrorCode = createCodeGuard(
  MOBILE_USERNAME_ERROR_CODES,
);

/**
 * 退会の API のパス（POST）
 * 退会APIパス
 *
 * 受け付けた後の工程はサーバーが最後まで進める。受付は冪等で、応答を
 * 失ったら同じ要求を送り直してよい。
 */
export const MOBILE_DELETE_ACCOUNT_API_PATH = `${MOBILE_API_PREFIX}/account/delete`;

/** 退会の受付の応答 */
export interface MobileDeleteAccountResponse {
  readonly status: AccountDeletionStatus;
}

/**
 * 退会の要求
 *
 * Apple でログインしたことがあり、サーバーが Apple の連携の取り消しに使う
 * トークンを持っていないときは、本文無しの要求が 409
 * `appleAuthorizationRequired` で断られる。アプリは Apple で確認し直して
 * 得た認可コードを付けて送り直す（退会では Apple 側の連携も取り消す必要が
 * あり、そのトークンはコードからしか得られない）。
 */
export interface MobileDeleteAccountRequest {
  readonly appleAuthorizationCode?: string;
}

/**
 * 退会の API 固有の失敗の理由
 *
 * - `appleAuthorizationRequired` — Apple で確認し直した認可コードが要る（409）
 * - `appleRejected` — Apple がコードを受け付けなかった、またはこのアカウントの
 *   Apple ID のものではない（422）
 * - `appleUnavailable` — Apple に届かなかった（503）。後でやり直す
 * - `deleteFailed` — 受付そのものに失敗した（500）。やり直してよい
 */
export const MOBILE_DELETE_ACCOUNT_ERROR_CODES = [
  "appleAuthorizationRequired",
  "appleRejected",
  "appleUnavailable",
  "deleteFailed",
] as const;

/** 退会の API 固有の失敗の理由（{@link MOBILE_DELETE_ACCOUNT_ERROR_CODES}） */
export type MobileDeleteAccountErrorCode =
  (typeof MOBILE_DELETE_ACCOUNT_ERROR_CODES)[number];

/** 値が退会の API 固有の失敗の理由かを判定する型ガード */
export const isMobileDeleteAccountErrorCode = createCodeGuard(
  MOBILE_DELETE_ACCOUNT_ERROR_CODES,
);

/**
 * メールアドレスとパスワードで登録する API のパス（POST。ログイン不要）
 * メール登録APIパス
 *
 * 登録の本体は web の登録と同じ（同じアドレスの未確認の登録を作り直す）。
 * 確認メールには、アプリで入力する確認コードが載る。コードの確認はアプリが
 * 認証サーバーへ直接行う。
 */
export const MOBILE_SIGN_UP_API_PATH = `${MOBILE_API_PREFIX}/sign-up`;

/** メール登録の要求 */
export interface MobileSignUpRequest {
  readonly email: string;
  readonly password: string;
}

/**
 * メール登録の API 固有の失敗の理由（422）
 *
 * - `password:<キー>` — パスワードの規則に合わない（キーは
 *   `PASSWORD_VALIDATION_ERROR_KEYS`。辞書の `validation.password` を引く）
 * - `signUpFailed` — 登録できなかった。登録済みのアドレスもこれになる
 *
 * 回数の上限（IP 単位・アドレス単位）は共通の `rateLimited`（429）。
 */
export const MOBILE_SIGN_UP_ERROR_CODES = [
  "password:tooShort",
  "password:missingLetter",
  "password:missingDigit",
  "password:weak",
  "signUpFailed",
] as const;

/** メール登録の API 固有の失敗の理由（{@link MOBILE_SIGN_UP_ERROR_CODES}） */
export type MobileSignUpErrorCode = (typeof MOBILE_SIGN_UP_ERROR_CODES)[number];

/** 値がメール登録の API 固有の失敗の理由かを判定する型ガード */
export const isMobileSignUpErrorCode = createCodeGuard(
  MOBILE_SIGN_UP_ERROR_CODES,
);
