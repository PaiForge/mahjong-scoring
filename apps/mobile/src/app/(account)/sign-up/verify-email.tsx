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
 * 届かないときの案内は web の `/sign-up/verify-email` と同じ: 打ち間違いなら登録から
 * やり直す一文と、再送の後のクールダウン（`useResendCooldown`）。再送は登録の
 * API をもう一度呼ぶ — 前の登録は作り直され、前のコードは使えなくなる。認証
 * サーバーの再送を使わないのは、web で始めた登録にはリンクの形のメールが届くため。
 * やり直しは登録のフォームへ戻す（`useSwitchAuthScreen`）。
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
import { InlineTextLink } from "../../../lessons/components/chapter-link";
import { panelFrame } from "../../../lib/panel-styles";
import { colors } from "../../../lib/theme";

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
      <View style={[panelFrame, styles.trouble]}>
        <Text style={styles.troubleTitle}>{t("troubleTitle")}</Text>
        <Text style={styles.body}>{t("troubleDelay")}</Text>
        <Text style={styles.body}>{t("troubleSpam")}</Text>
        <Text style={styles.body} testID="sign-up-sent-typo">
          {t.rich("troubleTypo", {
            signUp: (chunks) => (
              <InlineTextLink onPress={() => switchAuthScreen("signUp")}>
                {chunks}
              </InlineTextLink>
            ),
          })}
        </Text>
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
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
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
  troubleTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.surface800,
  },
});
