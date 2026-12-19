"use server";

import { z } from "zod";
import { EMAIL_MAX_LENGTH } from "@mahjong-scoring/features/account/email";
import { cookies } from "next/headers";

import type { ActionResult } from "@/lib/action-types";
import { enforceIpRateLimit } from "@/lib/rate-limit-ip";
import type { RateLimitErrorCode } from "@/lib/rate-limit-ip";
import { createClient } from "@/lib/supabase/server";
import { registerEmailAccount } from "@/lib/users/email-sign-up";
import {
  SIGN_UP_REGISTRATION_COOKIE,
  SIGN_UP_REGISTRATION_COOKIE_OPTIONS,
} from "@/lib/users/sign-up-registration";
import { getPasswordValidationError } from "@mahjong-scoring/features/account/password";
import type { PasswordValidationErrorKey } from "@mahjong-scoring/features/account/password";

import { SIGN_UP_EMAIL_REDIRECT_TO } from "../_lib/email-redirect";

/**
 * サインアップの失敗理由
 *
 * パスワード起因の失敗は `password:<キー>` 形式で返し、クライアント側の
 * {@link parsePasswordActionError} が翻訳キーに戻す。`serviceUnavailable` は
 * 認証サーバーが答えられなかった失敗（`registerEmailAccount` が分ける）。
 */
export type SignUpError =
  | RateLimitErrorCode
  | `password:${PasswordValidationErrorKey}`
  | "signUpFailed"
  | "serviceUnavailable";

export type SignUpResult = ActionResult<SignUpError>;

/**
 * アドレスの形。書式は認証サーバーが見るので、ここは文字列であることと長さの
 * 天井だけ。パスワードは `getPasswordValidationError` が文字列以外を弾く
 */
const emailSchema = z.string().min(1).max(EMAIL_MAX_LENGTH);

/**
 * メールアドレス/パスワードによるサインアップ Server Action。
 * メールサインアップ
 *
 * 登録の本体（未確認の登録の作り直し・アドレス単位の回数）は
 * `registerEmailAccount` で、アプリ向けの登録 API と共有する。通ったら、作った
 * ユーザーの id をこのブラウザの cookie に入れる。確認のリンクを開いたのが
 * このブラウザかを `/auth/callback` が照合する（`sign-up-registration.ts`）。
 */
export async function signUp(
  email: string,
  password: string,
): Promise<SignUpResult> {
  // 文字列でないアドレスはレートリミットの鍵にも正規化にも使えない
  if (!emailSchema.safeParse(email).success) return { error: "signUpFailed" };
  const rateLimited = await enforceIpRateLimit("signUp");
  if (rateLimited) {
    return rateLimited;
  }

  const passwordError = getPasswordValidationError(password);
  if (passwordError) {
    return { error: `password:${passwordError}` };
  }

  const result = await registerEmailAccount(await createClient(), {
    email,
    password,
    emailRedirectTo: SIGN_UP_EMAIL_REDIRECT_TO,
  });
  if (!result.ok) return { error: result.error };

  if (result.userId !== undefined) {
    (await cookies()).set(
      SIGN_UP_REGISTRATION_COOKIE,
      result.userId,
      SIGN_UP_REGISTRATION_COOKIE_OPTIONS,
    );
  }
  return { success: true };
}
