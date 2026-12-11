/**
 * アカウント登録
 *
 * @description Apple（iOS だけ）・Google か、メールアドレスとパスワードで登録する。
 * Apple・Google はその場で登録とログインが済み、ユーザー名の設定へ進む。メールの
 * 登録は web のアプリ向け API を通し（`auth/email-sign-up.ts`）、確認メールに
 * 載った確認コードを次の画面で入力すると、アプリを離れずに登録と
 * ログインが済む。入力したパスワードは確認が済むまでメモリにだけ持つ。
 * ログインの画面との行き来では、入力したメールアドレスを互いに持っていく。
 * @flow 記録の案内（ホーム・マイページ）/ 設定の会員限定ゲート → 登録 → 確認コードの入力
 * （`/sign-up/verify-email`）→ ユーザー名の設定
 * （Apple・Google: 記録の案内 → 登録 → Apple・Google の画面 → ユーザー名の設定）
 *
 * 利用規約への同意は、登録の手段（Apple・Google・メール）より上に置いた一文で取る
 * （web の登録画面と同じ）。規約とプライバシーポリシーはマイページの「その他」と
 * 同じく web のページをブラウザで開く（英語の端末では `/en/terms`・`/en/privacy`）。
 */
import { useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslations } from "use-intl";
import {
  isPasswordValidationErrorKey,
  MIN_PASSWORD_LENGTH,
  validatePasswordPair,
} from "@mahjong-scoring/features/account/password";
import { webLocalePath } from "@mahjong-scoring/features/i18n/web-locale-path";

import { ExternalSignInSection } from "../../../auth/external-sign-in-section";
import { FormMessage } from "../../../auth/form-message";
import {
  rememberPendingSignUp,
  requestEmailSignUp,
  type SignUpRequestFailure,
} from "../../../auth/email-sign-up";
import { Button } from "../../../components/button";
import { Screen } from "../../../components/screen";
import { TextField } from "../../../components/text-field";
import { TextLink } from "../../../components/text-link";
import { SITE_URL } from "../../../lib/app-site-url";
import { InlineTextLink } from "../../../lessons/components/chapter-link";
import { colors } from "../../../lib/theme";
import { useAppLocale } from "../../../lib/use-app-locale";

/** 登録 API がパスワードの規則の失敗に付ける接頭辞（`password:<キー>`） */
const PASSWORD_FAILURE_PREFIX = "password:";

export default function SignUpScreen() {
  const t = useTranslations("signUp");
  const tAuth = useTranslations("auth");
  const tPassword = useTranslations("validation.password");
  const locale = useAppLocale();
  const router = useRouter();
  // ログインの画面から来たときは、そこで入力したメールアドレスが渡る（初期値だけで、書き換えられる）
  const { email: initialEmail = "" } = useLocalSearchParams<{
    email?: string;
  }>();
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);

  // 誤りは前に送った入力についてのもの。打ち直したら消す（ユーザー名の設定・ログインと同じ）
  const changeInput =
    (setValue: (value: string) => void) => (value: string) => {
      setValue(value);
      setError(undefined);
    };

  const failureMessage = (failure: SignUpRequestFailure): string => {
    // `password:tooShort` → validation.password.tooShort 等
    const passwordKey = failure.slice(PASSWORD_FAILURE_PREFIX.length);
    if (
      failure.startsWith(PASSWORD_FAILURE_PREFIX) &&
      isPasswordValidationErrorKey(passwordKey)
    ) {
      return tPassword(passwordKey, { minLength: MIN_PASSWORD_LENGTH });
    }
    if (failure === "rateLimited") return t("rateLimited");
    if (failure === "network") return tAuth("networkError");
    return t("emailSignUpError");
  };

  const submit = async () => {
    if (submitting) return;
    const invalid = validatePasswordPair(password, confirmPassword);
    if (invalid) {
      setError(
        invalid.type === "mismatch"
          ? t("passwordMismatch")
          : tPassword(invalid.key, { minLength: MIN_PASSWORD_LENGTH }),
      );
      return;
    }
    setSubmitting(true);
    setError(undefined);
    const trimmedEmail = email.trim();
    const failure = await requestEmailSignUp({
      email: trimmedEmail,
      password,
    });
    setSubmitting(false);
    if (failure !== undefined) {
      setError(failureMessage(failure));
      return;
    }
    // 確認コードの画面がコードの確認の後にこのパスワードを設定し直す
    rememberPendingSignUp({ email: trimmedEmail, password });
    // 確認コードの画面は登録のフォームの上に積む。打ち間違いを直すときは
    // 入力した値の残るこの画面へ戻る（`verify-email.tsx`）
    router.push({
      pathname: "/sign-up/verify-email",
      params: { email: trimmedEmail },
    });
  };

  return (
    <Screen title={t("pageTitle")} back contentStyle={styles.content}>
      <Text style={styles.consent} testID="sign-up-consent">
        {t.rich("consent", {
          terms: (chunks) => (
            <InlineTextLink
              onPress={() =>
                void Linking.openURL(
                  `${SITE_URL}${webLocalePath("/terms", locale)}`,
                )
              }
            >
              {chunks}
            </InlineTextLink>
          ),
          privacy: (chunks) => (
            <InlineTextLink
              onPress={() =>
                void Linking.openURL(
                  `${SITE_URL}${webLocalePath("/privacy", locale)}`,
                )
              }
            >
              {chunks}
            </InlineTextLink>
          ),
        })}
      </Text>
      <ExternalSignInSection mode="signUp" />
      <View style={styles.form}>
        <TextField
          label={t("emailLabel")}
          value={email}
          onChangeText={changeInput(setEmail)}
          placeholder={t("emailPlaceholder")}
          kind="email"
          testID="sign-up-email"
        />
        <TextField
          label={t("passwordLabel")}
          value={password}
          onChangeText={changeInput(setPassword)}
          placeholder={t("passwordPlaceholder")}
          kind="newPassword"
          secure
          testID="sign-up-password"
        />
        <TextField
          label={t("confirmPasswordLabel")}
          value={confirmPassword}
          onChangeText={changeInput(setConfirmPassword)}
          placeholder={t("confirmPasswordPlaceholder")}
          kind="newPassword"
          secure
          onSubmitEditing={() => void submit()}
          testID="sign-up-confirm-password"
        />
        {error !== undefined && <FormMessage tone="error">{error}</FormMessage>}
        <Button
          onPress={() => void submit()}
          disabled={submitting || !email || !password || !confirmPassword}
          fullWidth
          size="lg"
          testID="sign-up-submit"
        >
          {submitting ? t("emailSignUpLoading") : t("emailSignUp")}
        </Button>
        <Text style={styles.assurance}>{t("freeAssurance")}</Text>
      </View>
      <View style={styles.signInRow}>
        <Text style={styles.lead}>{tAuth("alreadyHaveAccount")}</Text>
        <TextLink
          onPress={() =>
            router.replace(
              email.trim()
                ? { pathname: "/sign-in", params: { email: email.trim() } }
                : "/sign-in",
            )
          }
          testID="sign-up-sign-in"
        >
          {tAuth("signInLinkText")}
        </TextLink>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 24,
  },
  form: {
    gap: 16,
  },
  consent: {
    fontSize: 15,
    lineHeight: 23,
    color: colors.surface700,
  },
  assurance: {
    fontSize: 13,
    textAlign: "center",
    color: colors.mutedForeground,
  },
  signInRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    justifyContent: "center",
  },
  lead: {
    fontSize: 15,
    color: colors.surface600,
  },
});
