"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import {
  AFTER_SIGN_UP_MODE,
  RESET_PASSWORD_MODE_PARAM,
} from "@/lib/users/sign-up-registration";

import { ResetPasswordForm } from "./reset-password-form";

/**
 * パスワード再設定の案内文とフォーム
 * パスワード再設定の本文
 *
 * @param afterSignUp - 登録したのとは別のブラウザで確認メールを開いた人か
 *   （案内文と、決めた後の行き先が変わる）
 */
export function ResetPasswordContent({
  afterSignUp,
}: {
  readonly afterSignUp: boolean;
}) {
  const t = useTranslations("resetPassword");
  return (
    <div className="space-y-6">
      <p className="text-center text-sm text-surface-500">
        {t(afterSignUp ? "afterSignUpDescription" : "description")}
      </p>
      <ResetPasswordForm afterSignUp={afterSignUp} />
    </div>
  );
}

/**
 * URL の `mode` を読んで {@link ResetPasswordContent} を描く
 * パスワード再設定の本文（URL の mode 付き）
 *
 * ページを静的のまま保つため、`mode` はサーバーではなくここで読む
 * （`useSearchParams` を読むので、ページは `Suspense` で包み、待つ間は
 * ふつうの再設定の本文を出す）。
 */
export function ResetPasswordContentFromUrl() {
  const afterSignUp =
    useSearchParams().get(RESET_PASSWORD_MODE_PARAM) === AFTER_SIGN_UP_MODE;
  return <ResetPasswordContent afterSignUp={afterSignUp} />;
}
