"use client";

import { useState } from "react";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { MIN_PASSWORD_LENGTH } from "@mahjong-scoring/features/account/password";
import { SETUP_USERNAME_PATH } from "@mahjong-scoring/features/routes";

import { localizedHref } from "@/i18n/public-path";

import { useAuthFormSubmit } from "../../_hooks/use-auth-form-submit";
import { usePasswordFormMessages } from "../../_hooks/use-password-form-messages";
import { AuthTextField } from "../../_components/auth-text-field";
import { AuthSubmitButton } from "../../_components/auth-submit-button";
import { AuthFormError } from "../../_components/auth-form-error";
import { useSupportedLocale } from "../../sign-in/_lib/use-supported-locale";
import { resetPassword } from "../_actions/reset-password";
import { toastOnArrival } from "@/app/_components/_lib/toast-on-arrival";

/**
 * パスワード再設定フォーム。
 * Server Action 経由で Supabase の updateUser を呼び出す。
 * パスワード再設定フォーム
 *
 * 成功後は今の言語のマイページへ遷移する（英語なら `/en/mypage`。接頭辞は
 * `localizedHref`。`@/i18n/navigation` は公開状態の表ごとクライアントの JS に
 * 載るので読まない）。トーストの預かりはロケール非依存のパスで渡す
 * （`toastOnArrival` が接頭辞を外して比べる）。
 *
 * 登録したのとは別のブラウザで確認メールを開いた人（`afterSignUp`）は、まだ
 * ユーザー名を決めていないので、マイページではなくユーザー名の設定へ送る
 * （`/auth/callback` がパスワードを置き換えてここへ送る）。
 */
export function ResetPasswordForm({
  afterSignUp = false,
}: {
  readonly afterSignUp?: boolean;
}) {
  const t = useTranslations("resetPassword");
  const tCommon = useTranslations("common");
  const { validatePair, mapPasswordError } =
    usePasswordFormMessages("resetPassword");
  const router = useRouter();
  const locale = useSupportedLocale();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const { error, isLoading, submit } = useAuthFormSubmit();

  const handleSubmit = (e: React.SubmitEvent) => {
    e.preventDefault();
    void submit({
      validate: () => validatePair(password, confirmPassword),
      action: () => resetPassword(password),
      mapError: (code) => {
        if (code === "rateLimited") return t("rateLimited");
        // 認証サーバーが答えられなかった。入力の誤りとは言わない
        if (code === "serviceUnavailable") return tCommon("serviceUnavailable");
        return mapPasswordError(code) ?? t("error");
      },
      onSuccess: () => {
        const destination = afterSignUp ? SETUP_USERNAME_PATH : "/mypage";
        toastOnArrival(
          destination,
          t(afterSignUp ? "afterSignUpSuccessToast" : "successToast"),
          "success",
        );
        router.push(localizedHref(destination, locale));
      },
    });
  };

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-sm mx-auto space-y-4">
      <AuthFormError message={error} />

      <AuthTextField
        id="reset-password"
        label={t("passwordLabel")}
        type="password"
        value={password}
        onChange={setPassword}
        minLength={MIN_PASSWORD_LENGTH}
        autoComplete="new-password"
        placeholder={t("passwordPlaceholder")}
      />

      <AuthTextField
        id="reset-confirm-password"
        label={t("confirmPasswordLabel")}
        type="password"
        value={confirmPassword}
        onChange={setConfirmPassword}
        minLength={MIN_PASSWORD_LENGTH}
        autoComplete="new-password"
        placeholder={t("confirmPasswordPlaceholder")}
      />

      <AuthSubmitButton loading={isLoading}>
        {isLoading ? t("submitLoading") : t("submit")}
      </AuthSubmitButton>
    </form>
  );
}
