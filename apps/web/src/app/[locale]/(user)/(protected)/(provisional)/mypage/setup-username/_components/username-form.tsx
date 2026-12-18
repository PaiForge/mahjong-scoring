"use client";

import { type ReactNode, type SubmitEvent, useCallback, useState } from "react";
import { ProfileTextField } from "@/app/[locale]/(user)/(protected)/_components/profile-text-field";

import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";

import { TEXT_LINK_CLASSES } from "@/app/_components/_lib/link-classes";
import type { NavTarget } from "@/app/[locale]/(user)/_components/_lib/locale-links";
import {
  JapaneseOnlyMark,
  LocaleNavLink,
} from "@/app/[locale]/(user)/_components/locale-nav-link";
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

interface UsernameFormProps {
  /** 表示している利用規約の版。同意と一緒に送り返す（サーバーが現行版と照合する） */
  readonly termsVersion: string;
  /** 利用規約のページへのリンク先（ページの言語で解決済み） */
  readonly termsLink: NavTarget;
  /** 言語をまたいで日本語の規約へ張るときに添える「日本語のみ」の文言 */
  readonly japaneseOnlyLabel: string;
}

/**
 * ユーザー名登録フォーム。
 * 初回ログイン後にユーザー名と表示名を設定し、利用規約への同意を取る。
 *
 * ユーザー名セットアップフォーム
 *
 * 表示した規約の版（`termsVersion`）を同意と一緒に送り、サーバーが現行版と
 * 照合する。送るまでの間に版が上がっていれば（`terms_version_mismatch`）、
 * チェックを外し、ページを読み直して新しい版を受け取り、もう一度同意を求める。
 * 読み直してもクライアントの状態は残るので、入力したユーザー名と表示名は消えない。
 *
 * @design 同意はチェックボックスで取り、入れるまで登録ボタンを押せない
 * web では同意はフォームの中の 1 項目なのでチェックボックスにする（アプリは
 * 1 画面の操作なのでスイッチ）。どちらも同意を入れるまで登録ボタンを無効にする。
 * 規約のリンクは新しいタブで開き、読みに行っても入力を失わせない。
 */
export function UsernameForm({
  termsVersion,
  termsLink,
  japaneseOnlyLabel,
}: UsernameFormProps) {
  const t = useTranslations("setupUsername");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const rawLocale = useLocale();
  const locale = isSupportedLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  const [termsAgreed, setTermsAgreed] = useState(false);
  const [termsError, setTermsError] = useState<string | undefined>(undefined);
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

  const handleTermsAgreedChange = (checked: boolean) => {
    setTermsAgreed(checked);
    if (checked) {
      setTermsError(undefined);
    }
  };

  const handleGenerateUsername = () => {
    handleUsernameChange(generateUsername());
  };

  const handleSubmit = async (e: SubmitEvent) => {
    e.preventDefault();

    // ボタンは同意するまで無効だが、Enter での送信も同意なしには通さない
    if (!termsAgreed) {
      setTermsError(getValidationMessage("terms_not_accepted"));
      return;
    }

    const trimmedUsername = username.trim();
    const validationError = validateUsername(trimmedUsername);
    if (validationError) {
      setError(getValidationMessage(validationError));
      return;
    }

    setIsSubmitting(true);
    setError(undefined);
    setTermsError(undefined);

    try {
      const result = await registerUsername(
        trimmedUsername,
        displayName.trim() || undefined,
        termsVersion,
      );

      if ("error" in result) {
        // 同意の失敗は同意の欄に出す（それ以外はユーザー名の欄）
        if (
          result.error === "terms_not_accepted" ||
          result.error === "terms_version_mismatch"
        ) {
          // 画面を開いてから規約の版が上がった。読んでいない版への同意にしないため
          // チェックを外し、新しい版を読み直して（入力は残る）もう一度同意を求める
          if (result.error === "terms_version_mismatch") {
            setTermsAgreed(false);
            router.refresh();
          }
          setTermsError(getValidationMessage(result.error));
          setIsSubmitting(false);
          return;
        }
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

      <fieldset aria-describedby="termsNotice">
        <legend className="mb-1 block text-sm font-medium text-surface-800">
          {t("termsLabel")}
        </legend>
        <p
          id="termsNotice"
          className="text-xs leading-relaxed text-surface-500"
        >
          {t("termsNotice")}
        </p>
        <TermsCheckbox
          checked={termsAgreed}
          onChange={handleTermsAgreedChange}
          label={t.rich("termsAgreeRich", {
            terms: (chunks) => (
              <LocaleNavLink
                navTarget={termsLink}
                linkKind="plain"
                target="_blank"
                rel="noopener noreferrer"
                className={TEXT_LINK_CLASSES}
              >
                {chunks}
                {termsLink.crossLocale && (
                  <JapaneseOnlyMark label={japaneseOnlyLabel} />
                )}
              </LocaleNavLink>
            ),
          })}
        />
        {termsError && (
          <p className="mt-1 text-sm text-destructive">{termsError}</p>
        )}
      </fieldset>

      <Button
        type="submit"
        size="lg"
        fullWidth
        disabled={isSubmitting || username.trim().length === 0 || !termsAgreed}
      >
        {isSubmitting ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}

/**
 * 利用規約への同意のチェックボックス
 * 規約同意チェック
 *
 * 見た目は練習の設定の小さなチェックボックス（`SmallCheckbox`）に揃える。
 * あちらはラベルが文字列だけなので、規約のリンクを含むラベルを置けるよう
 * ここで同じ形を組む。リンクを押したときはリンクが開き、チェックは切り替わらない。
 */
function TermsCheckbox({
  checked,
  onChange,
  label,
}: {
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  readonly label: ReactNode;
}) {
  return (
    <label className="group mt-2 flex cursor-pointer items-center gap-3 rounded-lg border border-transparent px-2 py-1.5 transition-all hover:bg-surface-50">
      <div className="relative flex shrink-0 items-center justify-center">
        <input
          type="checkbox"
          name="termsAgreed"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer size-5 cursor-pointer appearance-none rounded-sm border-2 border-surface-400 bg-input transition-all checked:border-action checked:bg-action hover:border-surface-500 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1 dark:focus:ring-offset-card"
        />
        <svg
          className="pointer-events-none absolute size-3.5 text-action-foreground opacity-0 transition-opacity peer-checked:opacity-100"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="3"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M5 13l4 4L19 7"
          />
        </svg>
      </div>
      <span className="text-sm font-medium text-surface-700 group-hover:text-surface-900">
        {label}
      </span>
    </label>
  );
}
