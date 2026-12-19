/**
 * 退会
 *
 * @description アカウントを削除する（App Store の審査ガイドライン 5.1.1(v):
 * アカウントを作れるアプリはアプリの中で削除できること）。web の退会と
 * 同じ受付をサーバーで行い、消える内容も同じ文言で示す。受け付けた後の
 * 工程はサーバーが最後まで進めるので（一時障害で残った分も再開する）、
 * 受け付けたらこの端末のログイン状態を捨ててゲストに戻り、マイページで
 * 受け付けたことを知らせる。BAN 中・ユーザー名を決める前でも退会できる。
 * Apple でログインしたことがあり、サーバーが Apple の連携の取り消しに使う
 * トークンを持っていなければ、退会の前に Apple のシートで確認し直す。
 * @flow マイページ → アカウント → 退会 → 確認 → マイページへ戻る
 */
import { MYPAGE_PATH } from "@mahjong-scoring/features/routes";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslations } from "use-intl";

import {
  deleteOwnAccount,
  type DeleteAccountFailure,
} from "../../../auth/account-api";
import { FormMessage } from "../../../auth/form-message";
import { Button } from "../../../components/button";
import { ConfirmationModal } from "../../../components/confirmation-modal";
import { Screen } from "../../../components/screen";
import { SectionTitle } from "../../../components/section-title";
import { panelFrameStyle } from "../../../lib/panel-styles";
import { themed } from "../../../lib/use-theme";

/** 退会の失敗を辞書のキーに写す（`deleteAccount.*`） */
function deletionErrorKey(
  error: DeleteAccountFailure,
):
  | "rateLimited"
  | "networkError"
  | "appleRequired"
  | "appleMismatch"
  | "appleNotSupported"
  | "error" {
  switch (error) {
    case "rateLimited":
      return "rateLimited";
    case "network":
    case "appleUnavailable":
      return "networkError";
    case "appleCanceled":
    case "appleAuthorizationRequired":
      return "appleRequired";
    case "appleRejected":
      return "appleMismatch";
    case "appleNotSupported":
      return "appleNotSupported";
    case "unauthorized":
    case "deleted":
    case "banned":
    case "authUnavailable":
    case "userChanged":
    case "serverError":
    case "unknown":
    case "deleteFailed":
      return "error";
    default: {
      const exhaustive: never = error;
      return exhaustive;
    }
  }
}

export default function DeleteAccountScreen() {
  const styles = useStyles();
  const t = useTranslations("deleteAccount");
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);

  const remove = async () => {
    setConfirming(false);
    setDeleting(true);
    setError(undefined);
    const result = await deleteOwnAccount();
    setDeleting(false);
    if ("error" in result) {
      setError(t(deletionErrorKey(result.error)));
      return;
    }
    // 受け付けた知らせ（完了か、残りをサーバーが続けているか）はマイページの
    // 先頭が出す（deleteOwnAccount が知らせを立てる）
    router.dismissTo(MYPAGE_PATH);
  };

  return (
    <Screen title={t("pageTitle")} back contentStyle={styles.content}>
      <SectionTitle>{t("sectionTitle")}</SectionTitle>
      <Text style={styles.warning}>{t("warning")}</Text>
      <View style={[styles.panel, styles.consequences]}>
        {/*
          印は言語に依らない `•`（U+2022）。和文の中黒 `・` は英語の画面に日本語の文字として
          残り、印は訳文ではないので辞書にも置かない（プラン画面・レッスン本文と同じ印）
        */}
        {(["personalData", "scoresRemoved", "usernameLocked"] as const).map(
          (key) => (
            <Text key={key} style={styles.consequence}>
              {`• ${t(`consequences.${key}`)}`}
            </Text>
          ),
        )}
      </View>
      {error !== undefined && <FormMessage tone="error">{error}</FormMessage>}
      <Button
        onPress={() => setConfirming(true)}
        variant="danger"
        disabled={deleting}
        fullWidth
        size="lg"
        testID="account-delete-submit"
      >
        {deleting ? t("deleting") : t("confirmButton")}
      </Button>
      <ConfirmationModal
        isOpen={confirming}
        title={t("confirmTitle")}
        message={t("confirmMessage")}
        confirmText={t("confirmOk")}
        cancelText={t("confirmCancel")}
        confirmVariant="danger"
        testID="account-delete-submit"
        onConfirm={() => void remove()}
        onClose={() => setConfirming(false)}
      />
    </Screen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    panel: panelFrameStyle(colors),
    content: {
      gap: 20,
    },
    warning: {
      fontSize: 15,
      lineHeight: 23,
      color: colors.destructiveStrong,
      fontWeight: "600",
    },
    consequences: {
      padding: 16,
      gap: 8,
    },
    consequence: {
      fontSize: 15,
      lineHeight: 23,
      color: colors.surface700,
    },
  }),
);
