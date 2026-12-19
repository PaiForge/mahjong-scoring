"use server";

import { z } from "zod";
import { EMAIL_MAX_LENGTH } from "@mahjong-scoring/features/account/email";
import type { ActionResult } from "@/lib/action-types";
import { classifyAuthFailure } from "@/lib/auth-service-failure";
import { logExternalError } from "@/lib/log-error";
import { enforceIpRateLimit } from "@/lib/rate-limit-ip";
import type { RateLimitErrorCode } from "@/lib/rate-limit-ip";
import { createClient } from "@/lib/supabase/server";

import { SIGN_UP_EMAIL_REDIRECT_TO } from "../../_lib/email-redirect";

/**
 * 確認メール再送の失敗理由
 *
 * `serviceUnavailable` は認証サーバーが答えられなかった失敗
 * （`classifyAuthFailure`）。
 */
export type ResendEmailError =
  RateLimitErrorCode | "resendFailed" | "serviceUnavailable";

export type ResendEmailResult = ActionResult<ResendEmailError>;

/** アドレスの形。書式は認証サーバーが見る */
const emailSchema = z.string().min(1).max(EMAIL_MAX_LENGTH);

/**
 * 確認メール再送 Server Action。
 * メール再送アクション
 */
export async function resendEmail(email: string): Promise<ResendEmailResult> {
  const ipRateLimited = await enforceIpRateLimit("resendEmail");
  if (ipRateLimited) {
    return ipRateLimited;
  }

  if (!emailSchema.safeParse(email).success) return { error: "resendFailed" };
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: {
      emailRedirectTo: SIGN_UP_EMAIL_REDIRECT_TO,
    },
  });

  if (error) {
    switch (classifyAuthFailure(error)) {
      case "rateLimited":
        return { error: "rateLimited" };
      case "serviceUnavailable":
        logExternalError(
          "resendEmail",
          "the auth server could not answer",
          error,
        );
        return { error: "serviceUnavailable" };
      case "rejected":
        return { error: "resendFailed" };
    }
  }

  return { success: true };
}
