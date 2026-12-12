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
 *
 * 登録には利用規約への同意を求める。禁止事項と違反時の対応を説明し、
 * 「利用規約を読む」で web の規約を外部ブラウザで開き、同意のスイッチを
 * オンにするまで登録ボタンを押せない（キーボードの確定から送るときも同じ）。
 * 送るときは画面に出した規約の版（`termsVersion`）を添える。
 *
 * 規約の版は `GET /api/mobile/v1/me` の応答（`useAuth().account`）から読む。
 * アプリは規約を外部ブラウザで開くので版を自分では知らず、ビルドに定数で
 * 埋めると規約を改訂するたびに出回っている古いビルドが食い違う。`/me` は
 * この画面に来る直前に必ず読むので、版のための往復も増えない。
 * 版を読めていなければ項目ごと送らない — サーバーは版が無い・現行と違う
 * 登録を断らず、同意したものとみなして記録する（同意の表示を持たない
 * ストアの古い版でも登録できるようにするため。強制更新はできない）。
 * @design 同意の入力はスイッチ（設定画面と同じ `SettingToggleRow`）にする。
 * web はチェックボックスだが、アプリには設定画面で見慣れた同じ形のスイッチが
 * すでにあり、OS 標準の `Switch` は iOS と Android で形も色も違うので使わない。
 * 版を返す専用の API は足さない（`/me` で足りる）。
 * @flow ログイン → ユーザー名の設定 → 元の画面へ戻り、登録の完了をトーストで知らせる
 */
import { MYPAGE_ACCOUNT_DELETE_PATH } from "@mahjong-scoring/features/routes";
import { useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { getRandomBytes } from "expo-crypto";
import { useTranslations } from "use-intl";
import type { MobileUsernameErrorCode } from "@mahjong-scoring/features/account/mobile-api";
import type { UsernameErrorMessageKey } from "@mahjong-scoring/features/account/username-error-message";
import { usernameErrorMessageKey } from "@mahjong-scoring/features/account/username-error-message";
import {
  generateUsername,
  USERNAME_MAX_LENGTH,
} from "@mahjong-scoring/features/account/username";
import { webLocalePath } from "@mahjong-scoring/features/i18n/web-locale-path";

import type { ApiFailure } from "../../../auth/account-api";
import { registerUsername } from "../../../auth/account-api";
import { FormMessage } from "../../../auth/form-message";
import { refreshAccount, signOut, useAuth } from "../../../auth/use-auth";
import { useLeaveAuthFlow } from "../../../auth/use-leave-auth-flow";
import { Button } from "../../../components/button";
import { Screen } from "../../../components/screen";
import {
  SettingsCard,
  SettingToggleRow,
} from "../../../components/setting-toggle-row";
import { TextField } from "../../../components/text-field";
import { TextLink } from "../../../components/text-link";
import { showToast } from "../../../components/toast";
import { useOpenFromModal } from "../../../hooks/use-open-from-modal";
import { SITE_URL } from "../../../lib/app-site-url";
import { colors } from "../../../lib/theme";
import { useAppLocale } from "../../../lib/use-app-locale";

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
  const locale = useAppLocale();
  // 画面に出した規約の版。`/me` から読めていなければ undefined（送らない）
  const termsVersion = useAuth().account?.termsVersion;
  const [username, setUsername] = useState("");
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);

  const changeUsername = (value: string) => {
    setUsername(value);
    setError(undefined);
  };

  // 登録ボタンとキーボードの確定で同じ条件を使う
  const canSubmit = !submitting && username.trim() !== "" && agreedToTerms;

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(undefined);
    const trimmed = username.trim();
    const result = await registerUsername(
      termsVersion === undefined
        ? { username: trimmed }
        : { username: trimmed, termsVersion },
    );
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
        <View style={styles.terms}>
          <Text style={styles.termsNotice}>{t("termsNotice")}</Text>
          <View style={styles.termsLink}>
            <TextLink
              onPress={() =>
                void Linking.openURL(
                  `${SITE_URL}${webLocalePath("/terms", locale)}`,
                )
              }
              testID="read-terms"
            >
              {t("termsRead")}
            </TextLink>
          </View>
        </View>
        <SettingsCard>
          <SettingToggleRow
            title={t("termsAgree")}
            checked={agreedToTerms}
            onChange={setAgreedToTerms}
            testID="agree-to-terms"
          />
        </SettingsCard>
        {error !== undefined && <FormMessage tone="error">{error}</FormMessage>}
        <Button
          onPress={() => void submit()}
          disabled={!canSubmit}
          testID="setup-username-submit"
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
  terms: {
    gap: 4,
  },
  // 禁止事項と違反時の対応を伝える本文なので、補足（notice の 14pt）ではなく本文の大きさで出す
  termsNotice: {
    fontSize: 15,
    lineHeight: 23,
    color: colors.surface700,
  },
  // 文字リンクの左右の余白（当たり判定）を打ち消し、説明文と左端を揃える
  termsLink: {
    alignItems: "flex-start",
    marginHorizontal: -8,
  },
  links: {
    alignItems: "center",
    gap: 4,
  },
});
