import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { NextResponse } from "next/server";
import { z } from "zod";

import type {
  MobileSignUpErrorCode,
  MobileSignUpRequest,
} from "@mahjong-scoring/features/account/mobile-api";
import { getPasswordValidationError } from "@mahjong-scoring/features/account/password";

import { SITE_URL } from "@/config";

import { getSupabasePublicEnv } from "../supabase/env";
import { registerEmailAccount } from "../users/email-sign-up";

import { limitPublicMobileRequest } from "./public-rate-limit";
import { parseMobileBody } from "./request";
import {
  mobileJson,
  mobileRateLimited,
  mobileServerErrorLogged,
} from "./response";

/** 1 項目の長さの上限。メールアドレスは RFC の上限（254）を収める */
const FIELD_MAX_LENGTH = 320;

/** 本文の上限。2 項目が最悪の JSON のエスケープ（1 単位 6 バイト）でも収まる */
const BODY_MAX_BYTES = 8 * 1024;

const bodySchema: z.ZodType<MobileSignUpRequest> = z.object({
  email: z.string().max(FIELD_MAX_LENGTH),
  password: z.string().max(FIELD_MAX_LENGTH),
});

/** 確認メールのリンクの戻り先。アプリの確認メールはコードを載せるので使われない */
const EMAIL_REDIRECT_TO = `${SITE_URL}/auth/callback`;

function signUpFailure(error: MobileSignUpErrorCode): NextResponse {
  return mobileJson<{ error: MobileSignUpErrorCode }>(
    { error },
    { status: 422 },
  );
}

/**
 * メールアドレスとパスワードで登録する（アプリ向け。ログイン不要）
 * メール登録API（アプリ向け）
 *
 * web の登録と同じ検査（IP の回数・パスワードの規則）を掛けてから、同じ本体
 * （`registerEmailAccount`）を通す。同じアドレスの未確認の登録は作り直され、
 * アドレス単位の回数の上限もここで数える。通れば 200 `{ success: true }`、
 * 規則に合わない・登録できないときは 422、回数の上限は 429 `rateLimited`、
 * 認証サーバーが答えられなかったときは 500 `serverError`（送り直してよい。
 * 記録は `registerEmailAccount` が残す）。
 *
 * 登録元（`mobile`）をユーザーのメタデータに入れるので、確認メールには
 * アプリで入力する確認コードが載る（`scripts/email-templates/contents.ts`）。
 * コードの確認はアプリが認証サーバーへ直接 `verifyOtp` で行い、通ったら
 * その端末で入力したパスワードを設定し直す（`apps/mobile` の
 * `sign-up-confirmation.ts`）。web のように登録したブラウザを cookie で
 * 照合する仕組みは使わない（アプリは cookie を持たない）。
 *
 * `signUp` は利用者のセッションを持たないクライアントで呼ぶ。登録で
 * セッションは出ない（メールの確認が必須）。
 */
export async function handleMobileSignUp(
  request: Request,
): Promise<NextResponse> {
  const rateLimited = await limitPublicMobileRequest("signUp");
  if (rateLimited) return rateLimited;
  const body = await parseMobileBody(request, bodySchema, BODY_MAX_BYTES);
  if (!body.ok) return body.response;

  const email = body.data.email.trim();
  if (email === "") return signUpFailure("signUpFailed");
  const passwordError = getPasswordValidationError(body.data.password);
  if (passwordError) return signUpFailure(`password:${passwordError}`);

  const { url, publishableKey } = getSupabasePublicEnv();
  const supabase = createClient(url, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const result = await registerEmailAccount(supabase, {
    email,
    password: body.data.password,
    emailRedirectTo: EMAIL_REDIRECT_TO,
    client: "mobile",
  });
  if (result.ok) return mobileJson({ success: true });
  if (result.error === "rateLimited") return mobileRateLimited();
  if (result.error === "serviceUnavailable") return mobileServerErrorLogged();
  return signUpFailure(result.error);
}
