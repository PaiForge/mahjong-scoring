/**
 * ログイン
 *
 * @description Apple（iOS だけ）・Google か、メールアドレスとパスワードでログインする。
 * web で登録したアカウントもそのまま使える（同じ Supabase の認証）。ユーザー名をまだ
 * 決めていなければ、続けてユーザー名の設定へ進む。
 * パスワードを忘れた人は再設定のリンクを送る画面へ（新しいパスワードはメールの
 * リンクから web で決める。`forgot-password.tsx`）。メールの確認が済んでいない
 * 人には、エラーの下に「確認コードを送る」を出す。押すと、入力したアドレスと
 * パスワードで登録の API を呼び直して確認コードのメールを送り
 * （`auth/email-sign-up.ts`。web で始めた登録も、アプリで入力できるコードの形に
 * なる）、確認コードの画面（`sign-up/verify-email.tsx`）を積む。
 * 確認メールの画面（登録の後）・登録の画面から来たときは、そこで入力したメールアドレスを
 * 入れて開く。登録へ移るときも、ここで入力したアドレスを持っていく（アカウントが無いと
 * 気づいて登録へ移った人が、同じアドレスを打ち直さずに済むように）。
 * @flow 記録の案内（ホーム・マイページ）/ 設定の会員限定ゲート /
 * 確認メールの案内（登録の後）→ ログイン →
 * （ユーザー名の設定）→ 元の画面へ戻る
 */
import { SETUP_USERNAME_PATH } from "@mahjong-scoring/features/routes";
import { useRef, useState } from "react";
import { StyleSheet, Text, View, type TextInputInstance } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslations } from "use-intl";

import { ExternalSignInSection } from "../../auth/external-sign-in-section";
import { FormMessage } from "../../auth/form-message";
import { GOOGLE_SIGN_IN_AVAILABLE } from "../../auth/google-sign-in";
import {
  rememberPendingSignUp,
  requestEmailSignUp,
} from "../../auth/email-sign-up";
import { supabase } from "../../auth/supabase-client";
import { refreshAccount } from "../../auth/use-auth";
import {
  isAuthNetworkError,
  isAuthRateLimited,
} from "../../auth/auth-error-status";
import { useLeaveAuthFlow } from "../../auth/use-leave-auth-flow";
import { Button } from "../../components/button";
import { Screen } from "../../components/screen";
import { showToast } from "../../components/toast";
import { TextField } from "../../components/text-field";
import { TextLink } from "../../components/text-link";
import { themed } from "../../lib/use-theme";

/** ログインの失敗を辞書のキーに写す（`auth.*`） */
function signInErrorKey(
  code: string | undefined,
  status: number | undefined,
): "emailNotConfirmed" | "rateLimited" | "networkError" | "emailSignInError" {
  if (code === "email_not_confirmed") return "emailNotConfirmed";
  if (isAuthRateLimited(status) || code === "over_request_rate_limit")
    return "rateLimited";
  if (isAuthNetworkError(status)) return "networkError";
  return "emailSignInError";
}

export default function SignInScreen() {
  const styles = useStyles();
  const t = useTranslations("auth");
  const router = useRouter();
  const leaveAuthFlow = useLeaveAuthFlow();
  // 確認メールの画面・登録の画面から開いたときは、そこで入力したメールアドレスが渡る
  const { email: initialEmail = "" } = useLocalSearchParams<{
    email?: string;
  }>();
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);
  // 確認が済んでいなかったログイン（確認コードを送るのに使う）
  const [unconfirmed, setUnconfirmed] = useState<
    { readonly email: string; readonly password: string } | undefined
  >(undefined);
  const [sendingCode, setSendingCode] = useState(false);
  const passwordRef = useRef<TextInputInstance>(null);

  // 誤りは前に送った入力についてのもの。打ち直したら消す（再送の導線も同じ）
  const changeInput =
    (setValue: (value: string) => void) => (value: string) => {
      setValue(value);
      setError(undefined);
      setUnconfirmed(undefined);
    };

  const submit = async () => {
    if (!supabase || submitting) return;
    setSubmitting(true);
    setError(undefined);
    setUnconfirmed(undefined);
    const trimmedEmail = email.trim();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: trimmedEmail,
      password,
    });
    if (signInError) {
      setSubmitting(false);
      const key = signInErrorKey(signInError.code, signInError.status);
      setError(t(key));
      if (key === "emailNotConfirmed")
        setUnconfirmed({ email: trimmedEmail, password });
      return;
    }
    const account = await refreshAccount();
    setSubmitting(false);
    if (account && account.profile === null) {
      router.replace(SETUP_USERNAME_PATH);
      return;
    }
    leaveAuthFlow();
    showToast(t("signInSuccess"), "success");
  };

  // 認証サーバーはパスワードが合ったときだけ「確認が済んでいない」と答えるので、
  // 入力したパスワードは登録した人のもの。それで登録し直してコードを送る
  const sendCode = async () => {
    if (!unconfirmed || sendingCode) return;
    setSendingCode(true);
    const failure = await requestEmailSignUp(unconfirmed);
    setSendingCode(false);
    if (failure !== undefined) {
      setError(
        failure === "rateLimited"
          ? t("rateLimited")
          : failure === "network"
            ? t("networkError")
            : t("emailSignInError"),
      );
      return;
    }
    rememberPendingSignUp(unconfirmed);
    router.push({
      pathname: "/sign-up/verify-email",
      params: { email: unconfirmed.email },
    });
  };

  return (
    <Screen title={t("signInPageTitle")} back contentStyle={styles.content}>
      <ExternalSignInSection mode="signIn" />
      <View style={styles.form}>
        <TextField
          label={t("emailLabel")}
          value={email}
          onChangeText={changeInput(setEmail)}
          placeholder={t("emailPlaceholder")}
          kind="email"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          testID="sign-in-email"
        />
        <TextField
          ref={passwordRef}
          label={t("passwordLabel")}
          value={password}
          onChangeText={changeInput(setPassword)}
          placeholder={t("passwordPlaceholder")}
          kind="password"
          secure
          returnKeyType="done"
          onSubmitEditing={() => void submit()}
          testID="sign-in-password"
        />
        {error !== undefined && <FormMessage tone="error">{error}</FormMessage>}
        {unconfirmed !== undefined && (
          <TextLink
            onPress={() => void sendCode()}
            testID="sign-in-resend-confirmation"
          >
            {t("emailNotConfirmedResend")}
          </TextLink>
        )}
        <Button
          onPress={() => void submit()}
          disabled={submitting || !email || !password}
          fullWidth
          size="lg"
          testID="sign-in-submit"
        >
          {submitting ? t("emailSignInLoading") : t("emailSignIn")}
        </Button>
      </View>
      <View style={styles.links}>
        <TextLink
          onPress={() => router.push("/forgot-password")}
          testID="sign-in-forgot-password"
        >
          {t("forgotPasswordLink")}
        </TextLink>
        <View style={styles.signUpRow}>
          <Text style={styles.signUpLead}>{t("noAccountYet")}</Text>
          <TextLink
            onPress={() =>
              router.replace(
                email.trim()
                  ? { pathname: "/sign-up", params: { email: email.trim() } }
                  : "/sign-up",
              )
            }
            testID="sign-in-sign-up"
          >
            {t("signUpLinkText")}
          </TextLink>
        </View>
      </View>
      {/* Google のログインを出さないビルド（ビルドの変数に google が無い）のための案内。
          web で Google だけを使ってきた人も、パスワードを足せば同じアカウントに入れる */}
      {!GOOGLE_SIGN_IN_AVAILABLE && (
        <Text style={styles.hint}>{t("googleAccountHint")}</Text>
      )}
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
    links: {
      alignItems: "center",
      gap: 8,
    },
    signUpRow: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      justifyContent: "center",
    },
    signUpLead: {
      fontSize: 15,
      color: colors.surface600,
    },
    hint: {
      fontSize: 14,
      lineHeight: 22,
      color: colors.surface500,
    },
  }),
);
