import { SETUP_USERNAME_PATH } from "@mahjong-scoring/features/routes";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import * as AppleAuthentication from "expo-apple-authentication";
import { useRouter } from "expo-router";
import { useTranslations } from "use-intl";

import { Button } from "../components/button";
import { GoogleLogoIcon } from "../components/icons/icons";
import { showToast } from "../components/toast";
import { radius } from "../lib/theme";
import { themed, useTheme } from "../lib/use-theme";
import { signInWithApple, useAppleSignInAvailable } from "./apple-sign-in";
import { FormMessage } from "./form-message";
import { GOOGLE_SIGN_IN_AVAILABLE, signInWithGoogle } from "./google-sign-in";
import { refreshAccount } from "./use-auth";
import { useLeaveAuthFlow } from "./use-leave-auth-flow";

/** Apple・Google のログインに共通する結果 */
type ExternalSignInResult = "signedIn" | "canceled" | "networkError" | "failed";

/**
 * Apple・Google のログインのボタンと、メールのフォームとの区切り
 * 外部ログイン欄
 *
 * 出せるボタンだけを並べ、1 つも出せない端末では何も出さない。
 * - Apple — iOS だけ。Apple の部品（`AppleAuthenticationButton`）をそのまま使う。
 *   文言・色・ロゴは Apple の決まり（Human Interface Guidelines）で、独自の
 *   ボタンに描き直さない。色はライトで黒、ダークで白（HIG は黒のボタンを暗い地に
 *   置かないよう求める）。上に置く（App Store の審査ガイドライン 4.8 は、Google 等の
 *   ログインを出すアプリに Apple のログインも同等の選択肢として求める）
 * - Google — ビルドの変数で出すと決めたビルドだけ（`GOOGLE_SIGN_IN_AVAILABLE`）。
 *   押すとアプリ内のブラウザが開く。Google のブランドの決まりに沿い、白地・枠・
 *   色付きの「G」・「Google でログイン」の文言にする
 *
 * ログインできたら、ユーザー名をまだ決めていなければユーザー名の設定へ、
 * 決めていれば元の画面へ戻る（メールのログインと同じ）。1 つを押している間は
 * もう 1 つも押せない。
 *
 * @param mode - `signIn` はログインの画面、`signUp` は登録の画面（ボタンの文言だけが変わる）
 */
export function ExternalSignInSection({
  mode,
}: {
  readonly mode: "signIn" | "signUp";
}) {
  const styles = useStyles();
  const { scheme } = useTheme();
  const t = useTranslations("auth");
  const router = useRouter();
  const leaveAuthFlow = useLeaveAuthFlow();
  const appleAvailable = useAppleSignInAvailable();
  const [submitting, setSubmitting] = useState<"apple" | "google" | undefined>(
    undefined,
  );
  const [error, setError] = useState<string | undefined>(undefined);

  if (!appleAvailable && !GOOGLE_SIGN_IN_AVAILABLE) return null;

  const submit = async (
    provider: "apple" | "google",
    signIn: () => Promise<ExternalSignInResult>,
  ) => {
    if (submitting) return;
    setSubmitting(provider);
    setError(undefined);
    const result = await signIn();
    if (result !== "signedIn") {
      setSubmitting(undefined);
      if (result === "networkError") setError(t("networkError"));
      if (result === "failed") setError(t("authError"));
      return;
    }
    const account = await refreshAccount();
    setSubmitting(undefined);
    if (account && account.profile === null) {
      router.replace(SETUP_USERNAME_PATH);
      return;
    }
    leaveAuthFlow();
    showToast(t("signInSuccess"), "success");
  };

  const googleLabel =
    mode === "signIn"
      ? submitting === "google"
        ? t("googleOAuthLoading")
        : t("googleOAuth")
      : submitting === "google"
        ? t("googleOAuthSignUpLoading")
        : t("googleOAuthSignUp");

  return (
    <View style={styles.section}>
      {appleAvailable && (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={
            mode === "signIn"
              ? AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN
              : AppleAuthentication.AppleAuthenticationButtonType.SIGN_UP
          }
          // HIG: 黒のボタンは暗い地に置かない。ダークでは白のボタンにする
          buttonStyle={
            scheme === "dark"
              ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
              : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
          }
          cornerRadius={radius.lg}
          style={styles.appleButton}
          onPress={() => void submit("apple", signInWithApple)}
        />
      )}
      {GOOGLE_SIGN_IN_AVAILABLE && (
        <Button
          variant="neutral"
          size="lg"
          fullWidth
          loading={submitting === "google"}
          disabled={submitting === "apple"}
          icon={<GoogleLogoIcon />}
          style={styles.googleButton}
          onPress={() => void submit("google", signInWithGoogle)}
          testID="sign-in-google"
        >
          {googleLabel}
        </Button>
      )}
      {error !== undefined && <FormMessage tone="error">{error}</FormMessage>}
      <View style={styles.separator}>
        <View style={styles.rule} />
        <Text style={styles.separatorText}>{t("or")}</Text>
        <View style={styles.rule} />
      </View>
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    section: {
      gap: 16,
    },
    appleButton: {
      height: 52,
      alignSelf: "stretch",
    },
    googleButton: {
      minHeight: 52,
    },
    separator: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    rule: {
      flex: 1,
      height: 1,
      backgroundColor: colors.panel,
    },
    separatorText: {
      fontSize: 14,
      color: colors.surface600,
    },
  }),
);
