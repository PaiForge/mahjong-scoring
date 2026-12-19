import {
  SETUP_USERNAME_PATH,
  MYPAGE_ACCOUNT_DELETE_PATH,
  MYPAGE_PATH,
} from "@mahjong-scoring/features/routes";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslations } from "use-intl";

import { isKnownAuthProvider } from "@mahjong-scoring/features/account/auth-provider";

import { refreshAccount, signOut, useAuth } from "../auth/use-auth";
import {
  dismissDeletionNotice,
  useDeletionNotice,
} from "../auth/use-deletion-notice";
import { ConfirmationModal } from "../components/confirmation-modal";
import { Divider } from "../components/divider";
import { LinkRow, LinkRowList } from "../components/link-row";
import { SectionTitle } from "../components/section-title";
import { TextLink } from "../components/text-link";
import { SkeletonGroup, SkeletonText } from "../components/skeleton";
import { showToast } from "../components/toast";
import { useLiveRegion } from "../hooks/use-live-region";
import { panelFrameStyle } from "../lib/panel-styles";
import { themed } from "../lib/use-theme";
import { BanNotice } from "./ban-notice";

/**
 * 退会を受け付けた知らせ。工程が残っている（pending）ときは完了と言わない
 *
 * 退会の後はゲストに戻ってマイページへ戻るので、マイページの先頭に置く。
 * 知らせが無ければ何も出さない。ログイン中も出さない — 知らせはゲストに
 * 戻った人へのもので、ログイン中のマイページはその時のアカウントのもの。
 * 知らせはログインした時点で捨てる（`use-auth.ts`）が、出すかどうかを
 * 捨てる順序に頼らずここでも決める。
 */
export function DeletionNoticePanel() {
  const styles = useStyles();
  const t = useTranslations("deleteAccount");
  const tAccount = useTranslations("settings.account");
  const notice = useDeletionNotice();
  const { status } = useAuth();
  const message =
    notice === undefined || status === "signedIn"
      ? undefined
      : notice === "completed"
        ? t("successToast")
        : t("acceptedToast");
  const liveRegion = useLiveRegion(message);
  if (message === undefined) return null;
  return (
    <View style={styles.notice} {...liveRegion}>
      <Text style={styles.noticeText}>{message}</Text>
      <TextLink onPress={dismissDeletionNotice}>
        {tAccount("dismissNotice")}
      </TextLink>
    </View>
  );
}

/**
 * アカウントの情報とログアウト・退会（ログイン中）
 * アカウント設定
 *
 * ユーザー名・メールアドレス・ログイン方法（web のアカウントのページと同じ）と、
 * ログアウト・退会を出す。ユーザー名を
 * 決めていなければ、その設定へ進む行を先頭に置く。BAN 中もログアウトと
 * 退会の行は出す（本人による退会は BAN の対象にしない）。ログアウトしたら
 * マイページへ戻る（ゲストに見せるアカウントの中身は無い）。
 */
export function SignedInAccount() {
  const styles = useStyles();
  const t = useTranslations("settings.account");
  const tAccount = useTranslations("mypageAccount");
  const tNav = useTranslations("nav");
  const router = useRouter();
  const { user, account, accountError } = useAuth();
  // アカウントを読んでいる間。ユーザー名の行の形を置いておき、読み終えたときに
  // 行が現れて下のメールアドレス・ログアウトを押し下げないようにする
  const accountLoading = account === undefined && accountError === undefined;
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  // 知らない値はそのまま出す（無いキーを引くと use-intl がエラーを出す）
  const providerLabel = (provider: string | undefined) =>
    isKnownAuthProvider(provider)
      ? tAccount(`login.providers.${provider}`)
      : (provider ?? tAccount("login.unknown"));

  return (
    <>
      {accountError === "banned" && (
        <>
          <BanNotice />
          <Text style={styles.failedText}>{t("banned")}</Text>
        </>
      )}
      {accountError !== undefined && accountError !== "banned" && (
        <View style={styles.failed}>
          <Text style={styles.failedText}>{t("loadFailed")}</Text>
          <TextLink onPress={() => void refreshAccount()}>
            {t("retry")}
          </TextLink>
        </View>
      )}
      {account?.profile === null && (
        <LinkRowList>
          <LinkRow
            title={t("usernameMissing")}
            description={t("usernameMissingDescription")}
            onPress={() => router.push(SETUP_USERNAME_PATH)}
          />
        </LinkRowList>
      )}
      <View style={styles.section}>
        <SectionTitle>{tAccount("login.title")}</SectionTitle>
        <View style={styles.info}>
          {account?.profile && (
            <>
              <InfoRow label={t("username")} value={account.profile.username} />
              <Divider />
            </>
          )}
          {accountLoading && (
            <>
              <InfoRowSkeleton />
              <Divider />
            </>
          )}
          <InfoRow label={t("email")} value={user?.email ?? "—"} />
          <Divider />
          <InfoRow
            label={tAccount("login.provider")}
            value={providerLabel(user?.provider)}
          />
        </View>
      </View>
      <LinkRowList>
        <LinkRow
          testID="account-sign-out"
          title={t("signOut")}
          onPress={() => setConfirmingSignOut(true)}
        />
        <LinkRow
          testID="account-delete"
          title={t("deleteAccount")}
          onPress={() => router.push(MYPAGE_ACCOUNT_DELETE_PATH)}
        />
      </LinkRowList>
      <ConfirmationModal
        isOpen={confirmingSignOut}
        title={t("signOutConfirmTitle")}
        message={t("signOutConfirmMessage")}
        confirmText={t("signOut")}
        cancelText={t("signOutCancel")}
        testID="account-sign-out"
        onConfirm={() => {
          setConfirmingSignOut(false);
          void signOut().then(() => {
            showToast(tNav("signOutSuccess"), "success");
            router.dismissTo(MYPAGE_PATH);
          });
        }}
        onClose={() => setConfirmingSignOut(false)}
      />
    </>
  );
}

function InfoRow({
  label,
  value,
}: {
  readonly label: string;
  readonly value: string;
}) {
  const styles = useStyles();
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

/**
 * 情報の 1 行（{@link InfoRow}）の読み込み中の形。余白と文字の大きさ（ラベル
 * 15pt・値 15pt の太字）を本物と同じにして高さをそろえる
 */
function InfoRowSkeleton() {
  const styles = useStyles();
  return (
    <SkeletonGroup style={styles.infoRow} testID="account-username-loading">
      <SkeletonText fontSize={15} width="25%" />
      <SkeletonText fontSize={15} fontWeight="600" width="35%" />
    </SkeletonGroup>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    section: {
      gap: 16,
    },
    notice: {
      ...panelFrameStyle(colors),
      padding: 16,
      gap: 4,
      alignItems: "flex-start",
    },
    noticeText: {
      fontSize: 15,
      lineHeight: 23,
      color: colors.surface800,
    },
    failed: {
      alignItems: "flex-start",
      gap: 4,
    },
    failedText: {
      fontSize: 15,
      color: colors.destructiveStrong,
    },
    info: {
      ...panelFrameStyle(colors),
      paddingHorizontal: 16,
    },
    infoRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 12,
      paddingVertical: 14,
    },
    infoLabel: {
      fontSize: 15,
      color: colors.surface600,
    },
    infoValue: {
      flexShrink: 1,
      fontSize: 15,
      fontWeight: "600",
      color: colors.surface900,
    },
  }),
);
