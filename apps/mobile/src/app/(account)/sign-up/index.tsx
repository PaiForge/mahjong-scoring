/**
 * アカウント登録
 *
 * @description Apple（iOS だけ）・Google か、メールアドレスとパスワードで登録する。
 * Apple・Google はその場で登録とログインが済み、ユーザー名の設定へ進む。メールの
 * 登録は web のアプリ向け API を通し（`auth/email-sign-up.ts`）、確認メールに
 * 載った確認コードを次の画面で入力すると、アプリを離れずに登録と
 * ログインが済む。入力したパスワードは確認が済むまでメモリにだけ持つ。
 * ログインの画面との行き来では、入力したメールアドレスを互いに持っていく。
 *
 * メールアドレスのドメインが大手のメールの打ち間違いに見える（`gnail.com`）ときは、
 * 欄の下に「もしかして …？」と直す操作を出す（`suggestEmailDomain`）。出すのは欄を
 * 離れたとき — 入力の途中の `gmail.co` は `gmail.com` の書きかけにすぎない。候補を
 * まだ見せていないアドレスで送信したら、送らずに先に候補を出す。一度見せたら、
 * 入力のままでも次の送信で送る（候補の 1 文字違いの実在のドメインもある）。
 *
 * 失敗は、どの欄のものかが決まるならその欄の下に出してフォーカスを移す（パスワードの
 * 規則 → パスワード、不一致 → 確認用）。欄の決まらない失敗（回数の上限・その他）は
 * ボタンの上に出す。
 * @flow 記録の案内（ホーム・マイページ）/ 設定の会員限定ゲート → 登録 → 確認コードの入力
 * （`/sign-up/verify-email`）→ ユーザー名の設定
 * （Apple・Google: 記録の案内 → 登録 → Apple・Google の画面 → ユーザー名の設定）
 *
 * 利用規約への同意は、登録の手段（Apple・Google・メール）より上に置いた一文で取る
 * （web の登録画面と同じ）。規約とプライバシーポリシーはマイページの「その他」と
 * 同じく web のページをブラウザで開く（英語の端末では `/en/terms`・`/en/privacy`）。
 */
import { useRef, useState } from "react";
import {
  Linking,
  StyleSheet,
  Text,
  View,
  type TextInputInstance,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslations } from "use-intl";
import {
  isPasswordValidationErrorKey,
  MIN_PASSWORD_LENGTH,
  validatePasswordPair,
} from "@mahjong-scoring/features/account/password";
import { suggestEmailDomain } from "@mahjong-scoring/features/account/email-domain-suggestion";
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
import { themed } from "../../../lib/use-theme";
import { useAppLocale } from "../../../lib/use-app-locale";

/** 登録 API がパスワードの規則の失敗に付ける接頭辞（`password:<キー>`） */
const PASSWORD_FAILURE_PREFIX = "password:";

/** 登録の失敗と、それを出す場所（`field` が undefined ならボタンの上） */
interface SignUpFormError {
  readonly field: "password" | "confirm" | undefined;
  readonly message: string;
}

export default function SignUpScreen() {
  const styles = useStyles();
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
  const [error, setError] = useState<SignUpFormError | undefined>(undefined);
  const [suggestion, setSuggestion] = useState<string | undefined>(undefined);
  // 候補を最後に調べたアドレス。見せていない候補を送信の前に 1 度だけ出すため
  const [suggestedFor, setSuggestedFor] = useState<string | undefined>(
    undefined,
  );
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);

  // 誤りは前に送った入力についてのもの。打ち直したら消す（ユーザー名の設定・ログインと同じ）
  const changeInput =
    (setValue: (value: string) => void) => (value: string) => {
      setValue(value);
      setError(undefined);
    };

  /** いまのアドレスの候補を出す。候補があれば true */
  const showSuggestion = (): boolean => {
    const address = email.trim();
    const suggested = suggestEmailDomain(address);
    setSuggestion(suggested);
    setSuggestedFor(address);
    return suggested !== undefined;
  };

  /** 失敗を出し、それが欄のものならその欄にフォーカスを移す */
  const fail = (failure: SignUpFormError) => {
    setError(failure);
    if (failure.field === "password") passwordRef.current?.focus();
    if (failure.field === "confirm") confirmRef.current?.focus();
  };

  const failureOf = (failure: SignUpRequestFailure): SignUpFormError => {
    // `password:tooShort` → validation.password.tooShort 等
    const passwordKey = failure.slice(PASSWORD_FAILURE_PREFIX.length);
    if (
      failure.startsWith(PASSWORD_FAILURE_PREFIX) &&
      isPasswordValidationErrorKey(passwordKey)
    ) {
      return {
        field: "password",
        message: tPassword(passwordKey, { minLength: MIN_PASSWORD_LENGTH }),
      };
    }
    if (failure === "rateLimited")
      return { field: undefined, message: t("rateLimited") };
    if (failure === "network")
      return { field: undefined, message: tAuth("networkError") };
    return { field: undefined, message: t("emailSignUpError") };
  };

  /** その欄の誤りの文言。無ければ undefined */
  const errorFor = (field: SignUpFormError["field"]) =>
    error !== undefined && error.field === field ? error.message : undefined;
  const passwordError = errorFor("password");
  const confirmError = errorFor("confirm");
  const formError = errorFor(undefined);

  const submit = async () => {
    if (submitting || !email.trim() || !password || !confirmPassword) return;
    if (suggestedFor !== email.trim() && showSuggestion()) return;
    const invalid = validatePasswordPair(password, confirmPassword);
    if (invalid) {
      fail(
        invalid.type === "mismatch"
          ? { field: "confirm", message: t("passwordMismatch") }
          : {
              field: "password",
              message: tPassword(invalid.key, {
                minLength: MIN_PASSWORD_LENGTH,
              }),
            },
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
      fail(failureOf(failure));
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
          onChangeText={(value) => {
            changeInput(setEmail)(value);
            setSuggestion(undefined);
          }}
          onBlur={showSuggestion}
          hint={
            suggestion === undefined
              ? undefined
              : t("emailSuggestion", { email: suggestion })
          }
          hintAction={
            suggestion === undefined
              ? undefined
              : {
                  title: t("useEmailSuggestion", {
                    domain: suggestion.slice(suggestion.lastIndexOf("@") + 1),
                  }),
                  onPress: () => {
                    setEmail(suggestion);
                    setSuggestion(undefined);
                    setSuggestedFor(suggestion);
                  },
                  testID: "sign-up-email-suggestion",
                }
          }
          placeholder={t("emailPlaceholder")}
          kind="email"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          testID="sign-up-email"
        />
        <TextField
          ref={passwordRef}
          label={t("passwordLabel")}
          value={password}
          onChangeText={changeInput(setPassword)}
          hint={passwordError}
          error={passwordError !== undefined}
          placeholder={t("passwordPlaceholder")}
          kind="newPassword"
          secure
          returnKeyType="next"
          onSubmitEditing={() => confirmRef.current?.focus()}
          testID="sign-up-password"
        />
        <TextField
          ref={confirmRef}
          label={t("confirmPasswordLabel")}
          value={confirmPassword}
          onChangeText={changeInput(setConfirmPassword)}
          hint={confirmError}
          error={confirmError !== undefined}
          placeholder={t("confirmPasswordPlaceholder")}
          kind="newPassword"
          secure
          returnKeyType="done"
          onSubmitEditing={() => void submit()}
          testID="sign-up-confirm-password"
        />
        {formError !== undefined && (
          <FormMessage tone="error">{formError}</FormMessage>
        )}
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

const useStyles = themed((colors) =>
  StyleSheet.create({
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
  }),
);
