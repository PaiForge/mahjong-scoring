/**
 * 確認コードの入力
 *
 * @description 登録（またはログインで確認が済んでいないと分かった）の後、確認メールに
 * 載った確認コードを入力して登録を終える。コードが通ったら、この端末で
 * 入力したパスワードをアカウントのパスワードに設定し直し（他の人が同じアドレスで
 * 後から登録し直していても、その人のパスワードを残さないため。
 * `auth/email-sign-up.ts`）、登録のフォームごとユーザー名の設定へ置き換える。
 *
 * 入力したパスワードは確認が済むまでメモリにだけ持つ（`rememberPendingSignUp`）。
 * アプリが終了して失ったときは、確認を続けず登録からやり直してもらう。
 *
 * 送ったアドレスは前後の文より大きく、1 行に置く。コードが届かない理由で多いのは
 * アドレスの打ち間違いで、送信は成功しメールは後で戻るだけなので、アプリには
 * 分からない。文の中では @ より前の 1 文字の違いを読み飛ばしやすい。
 *
 * 届かないときのものは確認ボタンの下の 1 枚の枠にまとめる（遅延・迷惑メール・再送・
 * 「メールアドレスを変更」の順）。ほとんどの人はコードを受け取り、どれも使わない。
 * 変更はこの画面で直さず、入力した値の残る登録のフォームへ戻す
 * （`useSwitchAuthScreen`）— アドレスが変われば登録し直しになるため。再送は登録の
 * API をもう一度呼ぶ — 前の登録は作り直され、前のコードは使えなくなる。認証
 * サーバーの再送を使わないのは、web で始めた登録にはリンクの形のメールが届くため。
 * 再送の後はクールダウンを置く（`useResendCooldown`）。
 *
 * 確認メールはブラウザで確認するリンクも載せる。リンクで確認するとコードは使い
 * 切られ、ここへ戻ってもコードでは終えられないので、最後の行に「メールのリンクで
 * 確認した方は ログイン」を置く（ログインの画面へ、このアドレスを入れて移る）。
 * @flow 登録 / ログイン（確認が済んでいない）→ 確認コードの入力 → ユーザー名の設定
 */
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useTranslations } from "use-intl";
import { EMAIL_OTP_EXPIRY_MINUTES } from "@mahjong-scoring/features/account/email-otp";
import { useResendCooldown } from "@mahjong-scoring/features/account/use-resend-cooldown";

import {
  isAuthNetworkError,
  isAuthRateLimited,
} from "../../../auth/auth-error-status";
import {
  confirmSignUpCode,
  forgetPendingSignUp,
  pendingSignUpFor,
  requestEmailSignUp,
} from "../../../auth/email-sign-up";
import { FormMessage } from "../../../auth/form-message";
import { supabase } from "../../../auth/supabase-client";
import { refreshAccount } from "../../../auth/use-auth";
import { useSwitchAuthScreen } from "../../../auth/use-switch-auth-screen";
import { Button } from "../../../components/button";
import { Screen } from "../../../components/screen";
import { SectionTitle } from "../../../components/section-title";
import { TextField } from "../../../components/text-field";
import { showToast } from "../../../components/toast";
import { TextLink } from "../../../components/text-link";
import { panelFrameStyle } from "../../../lib/panel-styles";
import { themed } from "../../../lib/use-theme";

/**
 * 受け付ける確認コードの最長の桁数
 *
 * コードの桁数は認証サーバーの `otp_length`（本番は Dashboard の Email OTP Length。
 * 6〜10）で、アプリからは読めない。桁数を決め打ちすると、Dashboard の値が
 * `config.toml` とずれたときに届いたコードを入力しきれず登録を終えられなくなる
 * ので、上限まで受け付けて合否は `verifyOtp` に任せる。
 */
const MAX_CODE_LENGTH = 10;

export default function VerifyEmailScreen() {
  const styles = useStyles();
  const t = useTranslations("verifyEmail");
  const tAuth = useTranslations("auth");
  const switchAuthScreen = useSwitchAuthScreen();
  const { email = "" } = useLocalSearchParams<{ email?: string }>();
  // 描画のたびに読み直さない（確認が済んで忘れた後も画面を描き分けない）
  const [pending] = useState(() => pendingSignUpFor(email));
  const [code, setCode] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [codeError, setCodeError] = useState<string | undefined>(undefined);
  const [resending, setResending] = useState(false);
  const { cooldown, start: startCooldown } = useResendCooldown();
  const [resendResult, setResendResult] = useState<
    { readonly tone: "error" | "success"; readonly text: string } | undefined
  >(undefined);

  const changeCode = (value: string) => {
    // 貼り付けた空白・区切りは落とす
    setCode(value.replace(/\D/g, "").slice(0, MAX_CODE_LENGTH));
    setCodeError(undefined);
  };

  const confirm = async () => {
    if (!supabase || !pending || confirming || code.length === 0) return;
    setConfirming(true);
    setCodeError(undefined);
    const result = await confirmSignUpCode(supabase.auth, {
      email: pending.email,
      token: code,
      password: pending.password,
    });
    if (!result.ok) {
      setConfirming(false);
      setCodeError(
        isAuthRateLimited(result.status)
          ? t("rateLimited")
          : isAuthNetworkError(result.status)
            ? tAuth("networkError")
            : t("codeInvalid"),
      );
      return;
    }
    forgetPendingSignUp();
    await refreshAccount();
    setConfirming(false);
    // パスワードの設定し直しだけが失敗しても、登録は済んでいる（確認済みでログイン中）。
    // 次にログインできないときの道（再設定）を添えて完了として知らせる
    if (result.passwordSet) showToast(t("codeConfirmed"), "success");
    else showToast(t("codePasswordSetFailed"), "notice");
    switchAuthScreen("setupUsername");
  };

  const resend = async () => {
    if (!pending || resending || cooldown > 0) return;
    setResending(true);
    const failure = await requestEmailSignUp(pending);
    setResending(false);
    if (failure === undefined) {
      startCooldown();
      setCode("");
      setCodeError(undefined);
    }
    setResendResult(
      failure === undefined
        ? { tone: "success", text: t("codeResendSuccess") }
        : {
            tone: "error",
            text:
              failure === "rateLimited" ? t("rateLimited") : t("resendError"),
          },
    );
  };

  if (!pending) {
    return (
      <Screen title={t("pageTitle")} back contentStyle={styles.content}>
        <Text style={styles.body} testID="verify-email-sign-up-missing">
          {t("codeSignUpMissing")}
        </Text>
        <Button
          onPress={() => switchAuthScreen("signUp")}
          fullWidth
          size="lg"
          testID="verify-email-restart"
        >
          {t("codeSignUpMissingButton")}
        </Button>
      </Screen>
    );
  }

  return (
    <Screen title={t("pageTitle")} back contentStyle={styles.content}>
      <SectionTitle>{t("codeSectionTitle")}</SectionTitle>
      <View style={styles.sent}>
        <Text style={styles.body}>{t("codeSentTo")}</Text>
        <Text style={styles.email}>{pending.email}</Text>
        <Text style={styles.body}>
          {t("codeInstructions", {
            subject: t("mailSubject"),
            minutes: EMAIL_OTP_EXPIRY_MINUTES,
          })}
        </Text>
      </View>
      <View style={styles.form}>
        <TextField
          label={t("codeLabel")}
          value={code}
          onChangeText={changeCode}
          placeholder={t("codePlaceholder")}
          kind="oneTimeCode"
          maxLength={MAX_CODE_LENGTH}
          autoFocus
          onSubmitEditing={() => void confirm()}
          testID="verify-email-code"
        />
        {codeError !== undefined && (
          <FormMessage tone="error">{codeError}</FormMessage>
        )}
        <Button
          onPress={() => void confirm()}
          disabled={confirming || code.length === 0}
          fullWidth
          size="lg"
          testID="verify-email-confirm"
        >
          {confirming ? t("codeSubmitLoading") : t("codeSubmit")}
        </Button>
      </View>
      <View style={[styles.panel, styles.trouble]}>
        <Text style={styles.troubleTitle}>{t("troubleTitle")}</Text>
        <Text style={styles.body}>{t("troubleDelay")}</Text>
        <Text style={styles.body}>{t("troubleSpam")}</Text>
        <Text style={styles.body}>{t("codeTroubleResend")}</Text>
        <Button
          onPress={() => void resend()}
          variant="neutral"
          disabled={resending || cooldown > 0}
          fullWidth
          testID="sign-up-resend"
        >
          {resending
            ? t("resendLoading")
            : cooldown > 0
              ? t("resendCooldown", { seconds: cooldown })
              : t("codeResendButton")}
        </Button>
        {resendResult !== undefined && (
          <FormMessage tone={resendResult.tone}>
            {resendResult.text}
          </FormMessage>
        )}
        <TextLink
          onPress={() => switchAuthScreen("signUp")}
          testID="verify-email-change-email"
        >
          {t("codeChangeEmail")}
        </TextLink>
      </View>
      <View style={styles.signInRow}>
        <Text style={styles.lead}>{t("codeLinkFallback")}</Text>
        <TextLink
          onPress={() => switchAuthScreen("signIn", { email: pending.email })}
          testID="verify-email-sign-in"
        >
          {tAuth("signInLinkText")}
        </TextLink>
      </View>
    </Screen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    panel: panelFrameStyle(colors),
    content: {
      gap: 24,
    },
    sent: {
      gap: 8,
    },
    form: {
      gap: 16,
    },
    body: {
      fontSize: 15,
      lineHeight: 23,
      color: colors.surface700,
    },
    email: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.surface900,
    },
    trouble: {
      padding: 16,
      gap: 8,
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
    troubleTitle: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.surface800,
    },
  }),
);
