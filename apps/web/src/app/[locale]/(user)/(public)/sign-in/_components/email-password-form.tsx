"use client";

import { useState } from "react";

import Link from "next/link";
import { useTranslations } from "next-intl";

import { localizedHref } from "@/i18n/public-path";

import { useAuthFormSubmit } from "../../_hooks/use-auth-form-submit";
import { AuthTextField } from "../../_components/auth-text-field";
import { AuthSubmitButton } from "../../_components/auth-submit-button";
import { AuthFormError } from "../../_components/auth-form-error";
import { signIn } from "../_actions/sign-in";
import { useSupportedLocale } from "../_lib/use-supported-locale";
import { TEXT_LINK_CLASSES } from "@/app/_components/_lib/link-classes";
import { toastOnArrival } from "@/app/_components/_lib/toast-on-arrival";

/**
 * メールアドレス/パスワードによるサインインフォーム
 * メールログインフォーム
 *
 * @param redirectTo ログイン成功時の遷移先（公開 URL の形。英語なら `/en/...`）。
 *   未指定ならページの言語の `/mypage`（英語なら `/en/mypage`）。
 *   `page.tsx` 側で `sanitizeInternalRedirect` 済みの値を受け取る想定。
 *   読み込み直す遷移（`window.location.href`）なので、ここで最終の URL にする。
 *
 * 言語の接頭辞は `localizedHref` で付ける（マイページ・パスワードを忘れたときの
 * ページはどちらの言語でも公開している）。`@/i18n/navigation` はクライアントから
 * 読まない — 公開状態の表（`route-policy.ts`）ごとクライアントの JS に載るため
 * （`client-bundle-boundaries.test.ts`）。
 */
export function EmailPasswordForm({ redirectTo }: { redirectTo?: string }) {
  const t = useTranslations("auth");
  const tCommon = useTranslations("common");
  const locale = useSupportedLocale();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { error, isLoading, submit } = useAuthFormSubmit();

  const handleSubmit = (e: React.SubmitEvent) => {
    e.preventDefault();
    void submit({
      action: () => signIn(email, password),
      mapError: (code) => {
        if (code === "rateLimited") return t("rateLimited");
        // 認証サーバーが答えられなかった。資格情報の誤りとは言わない
        if (code === "serviceUnavailable") return tCommon("serviceUnavailable");
        return t("emailSignInError");
      },
      onSuccess: () => {
        const next = redirectTo ?? localizedHref("/mypage", locale);
        // 読み込み直した先で出す（預かりは sessionStorage を経由して残る）
        toastOnArrival(next, t("signInSuccess"), "success");
        // Hard navigation で Cookie の同期を確実にする。
        // router.push だと Server Component が Cookie 反映前にレンダリングされる可能性がある。
        window.location.href = next;
      },
    });
  };

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-sm mx-auto space-y-4">
      <AuthFormError message={error} />

      <AuthTextField
        id="signin-email"
        label={t("emailLabel")}
        type="email"
        value={email}
        onChange={setEmail}
        autoComplete="email"
        placeholder={t("emailPlaceholder")}
      />

      <AuthTextField
        id="signin-password"
        label={t("passwordLabel")}
        type="password"
        value={password}
        onChange={setPassword}
        autoComplete="current-password"
        placeholder={t("passwordPlaceholder")}
      />

      <AuthSubmitButton loading={isLoading}>
        {isLoading ? t("emailSignInLoading") : t("emailSignIn")}
      </AuthSubmitButton>

      <p className="text-center text-sm">
        <Link
          href={localizedHref("/forgot-password", locale)}
          className={TEXT_LINK_CLASSES}
        >
          {t("forgotPasswordLink")}
        </Link>
      </p>
    </form>
  );
}
