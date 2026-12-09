/**
 * ユーザー名の設定（本登録）
 *
 * @description 登録して最初にログインした後、ランキングなどに出るユーザー名を
 * 決める（web の `/mypage/setup-username` と同じ段階・同じ検証）。
 * web と違い表示名の欄を持たない（サーバーがユーザー名を流用する）。表示名は
 * web の公開プロフィールとランキングで他の利用者に見せる自由入力なので、
 * アプリでは受け付けない。代わりに、ユーザー名と成績が web のランキングに
 * 載ることと、設定で外せることを伝える。この段階
 * からもログアウトと退会に進める — ユーザー名を決めないまま
 * アカウントを消したい人を、ここで行き止まりにしない。名前を考えるのが
 * 手間な人には、web と同じくランダムなユーザー名の自動生成を添える。
 * @flow ログイン → ユーザー名の設定 → 元の画面へ戻り、登録の完了をトーストで知らせる
 */
import { MYPAGE_ACCOUNT_DELETE_PATH } from "@mahjong-scoring/features/routes";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { getRandomBytes } from "expo-crypto";
import { useTranslations } from "use-intl";
import type { MobileUsernameErrorCode } from "@mahjong-scoring/features/account/mobile-api";
import type { UsernameErrorMessageKey } from "@mahjong-scoring/features/account/username-error-message";
import { usernameErrorMessageKey } from "@mahjong-scoring/features/account/username-error-message";
import {
  generateUsername,
  USERNAME_MAX_LENGTH,
} from "@mahjong-scoring/features/account/username";

import type { ApiFailure } from "../../../auth/account-api";
import { registerUsername } from "../../../auth/account-api";
import { FormMessage } from "../../../auth/form-message";
import { refreshAccount, signOut } from "../../../auth/use-auth";
import { useLeaveAuthFlow } from "../../../auth/use-leave-auth-flow";
import { Button } from "../../../components/button";
import { Screen } from "../../../components/screen";
import { TextField } from "../../../components/text-field";
import { TextLink } from "../../../components/text-link";
import { showToast } from "../../../components/toast";
import { useOpenFromModal } from "../../../hooks/use-open-from-modal";
import { colors } from "../../../lib/theme";

/**
 * 登録の失敗を辞書のキーに写す（`setupUsername.validation.*`）
 *
 * アプリだけが持つ失敗（`ApiFailure`）だけをここで写し、残りは web と共有の
 * 対応表に渡す。`network` は辞書が別なので呼び出し側で分ける。
 */
function errorMessageKey(
  error: Exclude<MobileUsernameErrorCode | ApiFailure, "network">,
): UsernameErrorMessageKey {
  switch (error) {
    // 退会を受け付けた、または送る前にログインが変わった（ユーザーを指定して
    // 送る記録の同期だけが返す）。どちらもログインし直すしかない
    case "deleted":
    case "userChanged":
      return "unauthorized";
    case "authUnavailable":
    case "serverError":
      return "error";
    default:
      return usernameErrorMessageKey(error);
  }
}

export default function SetupUsernameScreen() {
  const t = useTranslations("setupUsername");
  const tAuth = useTranslations("auth");
  const tNav = useTranslations("nav");
  const tAccount = useTranslations("mypageAccount");
  const openFromModal = useOpenFromModal();
  const leaveAuthFlow = useLeaveAuthFlow();
  const [username, setUsername] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);

  const changeUsername = (value: string) => {
    setUsername(value);
    setError(undefined);
  };

  const submit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError(undefined);
    const result = await registerUsername({ username: username.trim() });
    if ("error" in result) {
      setSubmitting(false);
      setError(
        result.error === "network"
          ? tAuth("networkError")
          : t(`validation.${errorMessageKey(result.error)}`),
      );
      return;
    }
    await refreshAccount();
    setSubmitting(false);
    leaveAuthFlow();
    showToast(t("registered"), "success");
  };

  return (
    <Screen title={t("title")} back contentStyle={styles.content}>
      <Text style={styles.lead}>{t("lead")}</Text>
      <View style={styles.form}>
        <TextField
          label={t("usernameLabel")}
          labelAction={
            <TextLink
              onPress={() => changeUsername(generateUsername(getRandomBytes))}
              testID="generate-username"
            >
              {t("generateUsername")}
            </TextLink>
          }
          value={username}
          onChangeText={changeUsername}
          placeholder={t("usernamePlaceholder")}
          maxLength={USERNAME_MAX_LENGTH}
          kind="username"
          hint={[
            t("usernameHintChars"),
            t("usernameHintEdges"),
            t("cannotChange"),
          ].join("\n")}
          onSubmitEditing={() => void submit()}
        />
        <Text style={styles.notice} testID="setup-username-public-notice">
          {t("appPublicNotice")}
        </Text>
        {error !== undefined && <FormMessage tone="error">{error}</FormMessage>}
        <Button
          onPress={() => void submit()}
          disabled={submitting || !username.trim()}
          fullWidth
          size="lg"
        >
          {submitting ? t("submitting") : t("submit")}
        </Button>
      </View>
      <View style={styles.links}>
        <TextLink
          onPress={() => {
            void signOut().then(() => {
              leaveAuthFlow();
              showToast(tNav("signOutSuccess"), "success");
            });
          }}
        >
          {tNav("signOut")}
        </TextLink>
        {/* 退会はモーダルの外の通常の画面。上のモーダル（解答中の画面を含む）を閉じてから積む */}
        <TextLink onPress={() => openFromModal(MYPAGE_ACCOUNT_DELETE_PATH)}>
          {tAccount("deleteAccountLink")}
        </TextLink>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 24,
  },
  lead: {
    fontSize: 15,
    lineHeight: 23,
    color: colors.surface700,
  },
  form: {
    gap: 16,
  },
  notice: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.surface600,
  },
  links: {
    alignItems: "center",
    gap: 4,
  },
});
