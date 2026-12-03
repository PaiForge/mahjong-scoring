"use client";

import { type SubmitEvent, useCallback, useState } from "react";
import { ProfileTextField } from "@/app/[locale]/(user)/(protected)/_components/profile-text-field";

import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";

import { TEXT_LINK_CLASSES } from "@/app/_components/_lib/link-classes";
import { toastOnArrival } from "@/app/_components/_lib/toast-on-arrival";
import { localizedHref } from "@/i18n/public-path";
import {
  DEFAULT_LOCALE,
  isSupportedLocale,
} from "@mahjong-scoring/features/i18n/locales";
import {
  generateUsername,
  USERNAME_MAX_LENGTH,
  validateUsername,
} from "@mahjong-scoring/features/account/username";
import type { UsernameErrorCode } from "@mahjong-scoring/features/account/username-error-message";
import { usernameErrorMessageKey } from "@mahjong-scoring/features/account/username-error-message";
import { PROFILE_LIMITS } from "@mahjong-scoring/features/profile/validation";

import { registerUsername } from "../_actions/register-username";
import { Button } from "@/app/[locale]/(user)/_components/button";

/**
 * ユーザー名登録フォーム。
 * 初回ログイン後にユーザー名と表示名を設定する。
 *
 * ユーザー名セットアップフォーム
 */
export function UsernameForm() {
  const t = useTranslations("setupUsername");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const rawLocale = useLocale();
  const locale = isSupportedLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const getValidationMessage = useCallback(
    (errorKey: UsernameErrorCode): string =>
      t(`validation.${usernameErrorMessageKey(errorKey)}`),
    [t],
  );

  const handleUsernameChange = (value: string) => {
    setUsername(value);
    if (error) {
      setError(undefined);
    }
  };

  const handleGenerateUsername = () => {
    handleUsernameChange(generateUsername());
  };

  const handleSubmit = async (e: SubmitEvent) => {
    e.preventDefault();

    const trimmedUsername = username.trim();
    const validationError = validateUsername(trimmedUsername);
    if (validationError) {
      setError(getValidationMessage(validationError));
      return;
    }

    setIsSubmitting(true);
    setError(undefined);

    try {
      const result = await registerUsername(
        trimmedUsername,
        displayName.trim() || undefined,
      );

      if ("error" in result) {
        // 認証サーバーか DB が答えられなかったときは、ユーザー名の誤りではないので
        // 全アクション共通の文言（common.serviceUnavailable）を出す
        setError(
          result.error === "serviceUnavailable"
            ? tCommon("serviceUnavailable")
            : getValidationMessage(result.error),
        );
        setIsSubmitting(false);
        return;
      }

      // 本登録はここで完結する。着地はダッシュボード（ログイン済みの「/」。
      // proxy が /dashboard へ rewrite する）で、「次にやること」が最初の一歩を
      // 示す。プロフィール（アバター・自己紹介・SNS）は任意なのでここでは
      // 挟まず、マイページからいつでも編集できるままにする — 登録の直後に
      // 任意のフォームが続くと「まだ登録の続き」に見え、最初の学習までの
      // 距離が伸びる。
      // 遷移先は今の言語のトップ（`localizedHref`。英語は `/en`。ログイン済みの
      // `/en` も proxy が dashboard へ rewrite するので日本語と同じ着地になる）。
      // `@/i18n/navigation` は公開状態の表ごとクライアントの JS に載るので読まない。
      // トーストの預かりはロケール非依存のパス（`toastOnArrival` が接頭辞を外して比べる）。
      const next = "/";
      toastOnArrival(next, t("registered"), "success");
      router.push(localizedHref(next, locale));
    } catch {
      setError(getValidationMessage("unknown"));
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <ProfileTextField
        id="username"
        label={t("usernameLabel")}
        value={username}
        onChange={handleUsernameChange}
        placeholder={t("usernamePlaceholder")}
        maxLength={USERNAME_MAX_LENGTH}
        required
        autoFocus
        labelAction={
          <button
            type="button"
            onClick={handleGenerateUsername}
            className={`text-xs ${TEXT_LINK_CLASSES}`}
          >
            {t("generateUsername")}
          </button>
        }
      >
        {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
        <ul className="mt-2 list-inside list-disc space-y-0.5">
          <li className="text-xs text-destructive">{t("cannotChange")}</li>
          <li className="text-xs text-surface-500">{t("usernameHintChars")}</li>
          <li className="text-xs text-surface-500">{t("usernameHintEdges")}</li>
        </ul>
      </ProfileTextField>

      <ProfileTextField
        id="displayName"
        label={t("displayNameLabel")}
        value={displayName}
        onChange={setDisplayName}
        placeholder={t("displayNamePlaceholder")}
        maxLength={PROFILE_LIMITS.displayName}
      >
        <ul className="mt-2 list-inside list-disc">
          <li className="text-xs text-surface-500">
            {t("displayNameCanChange")}
          </li>
          <li className="text-xs text-surface-500">
            {t("displayNameMaxLength")}
          </li>
        </ul>
      </ProfileTextField>

      <Button
        type="submit"
        size="lg"
        fullWidth
        disabled={isSubmitting || username.trim().length === 0}
      >
        {isSubmitting ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
