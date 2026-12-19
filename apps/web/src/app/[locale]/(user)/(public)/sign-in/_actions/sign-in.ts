"use server";

import { z } from "zod";
import { EMAIL_MAX_LENGTH } from "@mahjong-scoring/features/account/email";
import type { ActionResult } from "@/lib/action-types";
import { logActivityEvent } from "@/lib/activity-log";
import { classifyAuthFailure } from "@/lib/auth-service-failure";
import { logExternalError } from "@/lib/log-error";
import { enforceIpRateLimit } from "@/lib/rate-limit-ip";
import type { RateLimitErrorCode } from "@/lib/rate-limit-ip";
import { createClient } from "@/lib/supabase/server";

/**
 * サインインの失敗理由
 *
 * アカウント列挙を防ぐため、認証失敗は理由を分けず `invalidCredentials` に畳む。
 *
 * 回数制限（`rateLimited`）と `serviceUnavailable` だけは分ける
 * （`classifyAuthFailure`）。認証サーバーの回数制限（429）・届かない・障害（5xx）は
 * 資格情報が正しいかどうかの答えではない。これを「メールアドレスかパスワードが
 * 違う」と出すと、障害の間、正しいパスワードの人がパスワードの再設定へ向かう。
 * どの失敗もそのアカウントが在るかどうかに依らないので、列挙の手掛かりにはならない。
 */
export type SignInError =
  RateLimitErrorCode | "invalidCredentials" | "serviceUnavailable";

export type SignInResult = ActionResult<SignInError>;

/** 引数の形。長さの天井は認証サーバーへ送る本文を抑えるためだけのもの */
const credentialsSchema = z.object({
  email: z.string().max(EMAIL_MAX_LENGTH),
  password: z.string().max(1000),
});

/**
 * メールアドレス/パスワードによるサインイン Server Action。
 * アカウント列挙を防ぐため、認証失敗時は汎用エラーを返す。
 * メールサインイン
 */
export async function signIn(
  email: string,
  password: string,
): Promise<SignInResult> {
  // 文字列でない値は認証サーバーへ送らず、資格情報の誤りと同じ応答にする
  if (!credentialsSchema.safeParse({ email, password }).success)
    return { error: "invalidCredentials" };
  const rateLimited = await enforceIpRateLimit("signIn");
  if (rateLimited) {
    return rateLimited;
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    // 回数制限・認証サーバーが答えられなかった失敗は、資格情報の誤りと言わない
    switch (classifyAuthFailure(error)) {
      case "rateLimited":
        return { error: "rateLimited" };
      case "serviceUnavailable":
        logExternalError("signIn", "the auth server could not answer", error);
        return { error: "serviceUnavailable" };
      case "rejected":
        return { error: "invalidCredentials" };
    }
  }

  logActivityEvent({ userId: data.user.id, action: "login" });

  return { success: true };
}
