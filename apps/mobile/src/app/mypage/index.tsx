import { useCallback, useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslations } from "use-intl";
import type { MobileMypageResponse } from "@mahjong-scoring/features/mypage/mobile-api";
import {
  LEADERBOARD_PATH,
  MYPAGE_ACCOUNT_PATH,
  MYPAGE_NOTIFICATIONS_PATH,
  MYPAGE_PLAN_PATH,
  MYPAGE_WEAK_YAKU_PATH,
  MY_RECORD_PATH,
  PREFERENCES_PATH,
} from "@mahjong-scoring/features/routes";

import { IAP_AVAILABLE } from "../../billing/iap-availability";
import {
  BellIcon,
  ChartIcon,
  LightbulbIcon,
  SettingsIcon,
  StarIcon,
  TrophyIcon,
  UserIcon,
} from "../../components/icons/icons";
import { IconTile, iconTileForegroundColor } from "../../components/icon-tile";
import { LinkRow, LinkRowList } from "../../components/link-row";
import { Screen, type ScreenHandle } from "../../components/screen";
import { SectionTitle } from "../../components/section-title";
import { useAuth } from "../../auth/use-auth";
import { useColors } from "../../lib/use-theme";
import { DeletionNoticePanel } from "../../mypage/account-section";
import { ActivityChart } from "../../mypage/activity-chart";
import { ProfileHeading } from "../../mypage/profile-heading";
import { fetchMypage } from "../../mypage/mypage-api";
import { MypageGate, MypageLoadFailed } from "../../mypage/mypage-gate";
import {
  AccountEntriesSkeleton,
  MypageSkeleton,
} from "../../mypage/mypage-skeleton";
import { useMypagePreviewSample } from "../../mypage/use-mypage-preview-sample";
import { useMypageRead } from "../../mypage/use-mypage-read";
import { UnreadCountBadge } from "../../notifications/unread-count-badge";
import { useReadUnreadAnnouncements } from "../../notifications/use-read-unread-announcements";
import { publishUnreadNotificationCount } from "../../notifications/unread-notifications";
import { useUnreadTotal } from "../../notifications/use-unread-total";
import { SiteLinksSection } from "../../mypage/site-links-section";
import { LanguageSettingsRow } from "../../mypage/language-settings-row";
import { AppVersionFooter } from "../../mypage/app-version-footer";
import { usePullToRefresh } from "../../components/screen-refresh";

/**
 * マイページ
 *
 * @description
 * web のマイページのトップ（`/mypage`）。プロフィールの見出しと、直近の
 * 経験値のアクティビティを出す。
 *
 * web と違うもの:
 * - アクティビティは web のスマホ幅と同じ直近 7 日の棒グラフだけ（PC 幅の
 *   46 週の格子は持たない）
 * - プロフィール編集を持たない。アバター・表示名・自己紹介・SNS は web の
 *   公開プロフィールに出る、他の利用者に見せる入力なので、アプリでは受け付けない
 *   （アプリで入力するのはユーザー名だけ）。web で設定したアバター・表示名は
 *   見出しに出す
 * - Pro プランの行は iOS だけ — Android は Pro を扱わない（購入・表示・
 *   回数制限のどれも出さない。Play Billing の実装は別の仕事）。通知の行は両方に
 *   出すが、「あなた宛て」の種別は今はすべて Pro の出来事（購入・期限切れ・付与・
 *   取り消し。App Store での購入・取り消しも通知になる）なので、Android の通知は
 *   運営からのお知らせだけになる
 * - web のヘッダーのベル（未読の件数）は持たない。アプリのヘッダーには置かず、
 *   未読の件数（あなた宛て + お知らせ）は「通知」の行の行末に出す（マイページを
 *   開くたびに読み直す）
 * - ランキングでの自分の順位への行を置く。アプリはランキングの詳細を持たず
 *   （他の利用者の名前・アバターを見せない）、練習の画面からランキングへの
 *   導線も無いので、入口をここに置く
 * - アカウント（web と同じくマイページから開く。ログアウトもそこにある）と
 *   設定（web はヘッダーのアカウントのメニュー。アプリはそれをマイページが
 *   兼ねる）の行を、記録の行とは別の枠でログイン中だけ出す。ユーザー名を
 *   決めていない人・アカウントを読めなかった人にも出す — ログアウトと退会が
 *   アカウントにある
 * - 退会した後はゲストとしてここへ戻るので、受け付けた知らせを先頭に出す
 * - ログアウト・退会でゲストに戻ったら先頭へ戻す。アカウントの行まで送った位置の
 *   ままだと、先頭の記録の案内が画面の外にあり、淡い見本だけが途中から見える
 * - 「その他」の手前に言語の行を、ゲストにもログイン中の人にも iOS だけで出す。
 *   押すと設定アプリのこのアプリの画面を開く（切り替えは OS に任せる。理由は
 *   `LanguageSettingsRow`）
 * - 末尾に「その他」（利用規約・プライバシーポリシー等の web のページ）を、
 *   ゲストにもログイン中の人にも出す。web のフッターに当たる場所がアプリには
 *   無く、マイページがその役を兼ねる（設定には置かない。理由は `SiteLinksSection`）
 * - 最後にアプリの版とビルド番号（iOS）を小さく出す。TestFlight のビルドと
 *   ストアのビルドのどちらを入れているかを利用者が確かめるため（`AppVersionFooter`）
 * - ゲストとユーザー名を決めていない人にも開く。web はこの段階でマイページを
 *   開かせないが、アプリはホームのヘッダーから誰でも押せる入口を置くので、
 *   登録すると並ぶ中身の見本（`MypagePreview`）を淡く描き、その上に記録の案内
 *   （ホームと同じ `RecordCtaCard`）を重ねてログイン・登録・ユーザー名の設定へ
 *   送る（重ね方は `MypageGate`）
 *
 * ホームの上に積む通常の画面（右から入り、OS の戻るでホームへ）。下から出る
 * モーダルにしない — 奥の画面（マイレコード・ランキング・アカウント等）と行き来する
 * ハブで、閉じて元の場所へ戻る画面ではない。ログイン・登録・プラン・ユーザー名の
 * 設定・設定は解答中の画面からも開くのでモーダル（`(account)`）のままで、ここからも
 * モーダルで出る（理由は `app/(account)/_layout.tsx`）。
 *
 * @flow
 * 1. ホームのヘッダー右の人型のアイコンから開く
 * 2. 段級位のピルで道場へ、アクティビティの棒でその日の内訳を見る
 * 3. 行からマイレコード・ランキングでの順位・Pro プラン（iOS）・通知・
 *    アカウント・設定・言語（iOS の設定アプリ）・web のページ（規約等）へ
 * 4. ゲスト・ユーザー名を決めていない人は記録の案内から登録・ログイン・
 *    ユーザー名の設定へ
 */
export default function MypageScreen() {
  const t = useTranslations("nav");
  const scrollRef = useRef<ScreenHandle>(null);
  const { status } = useAuth();
  // この画面はアカウントの画面の下に残っているので、戻る前に先頭へ送っておく
  const previousStatus = useRef(status);
  useEffect(() => {
    if (previousStatus.current === "signedIn" && status === "signedOut")
      scrollRef.current?.scrollToTop();
    previousStatus.current = status;
  }, [status]);
  return (
    <Screen
      title={t("mypage")}
      back
      contentStyle={styles.content}
      ref={scrollRef}
    >
      <DeletionNoticePanel />
      <MypageGate preview={<MypagePreview />} loading={<MypageSkeleton />}>
        {(userId) => <SignedInMypage userId={userId} />}
      </MypageGate>
      <AccountEntries />
      <LanguageSettingsRow />
      <SiteLinksSection />
      <AppVersionFooter />
    </Screen>
  );
}

function SignedInMypage({ userId }: { readonly userId: string }) {
  const t = useTranslations("mypage");
  const { state, reload } = useMypageRead(
    useCallback(() => fetchMypage(userId), [userId]),
  );
  usePullToRefresh(reload);
  useReadUnreadAnnouncements(userId);
  // ホームのアバターのバッジも同じ件数にそろえる
  const unreadCount =
    state.kind === "loaded" ? state.value.unreadNotificationCount : undefined;
  useEffect(() => {
    if (IAP_AVAILABLE && unreadCount !== undefined)
      publishUnreadNotificationCount(userId, unreadCount);
  }, [userId, unreadCount]);
  const unreadTotal = useUnreadTotal(userId);
  // 読み終えるまで中身と同じ高さの形を出す（下のアカウントの行等を押し下げない）
  if (state.kind === "loading") return <MypageSkeleton />;
  if (state.kind === "failed")
    return <MypageLoadFailed message={t("loadFailed")} onRetry={reload} />;
  return <MypageBody mypage={state.value} unreadCount={unreadTotal} />;
}

/**
 * マイページの中身（見出し・アクティビティ・各機能への行）
 *
 * 未読の通知があるときは、通知の行を各機能の行から外して見出しの直下に出す。
 * 各機能の行はアクティビティの下にあり、スクロールしないと未読に気づけない。
 *
 * プランの行は、ストアを使えるビルド（`IAP_AVAILABLE`）だけに出す。
 *
 * @param unreadCount - 未読の件数（あなた宛ての通知 + お知らせ）
 */
function MypageBody({
  mypage,
  unreadCount,
}: {
  readonly mypage: MobileMypageResponse;
  readonly unreadCount: number;
}) {
  const notificationsFirst = unreadCount > 0;
  return (
    <>
      <ProfileHeading mypage={mypage} />
      {notificationsFirst && (
        <LinkRowList>
          <NotificationsRow unreadCount={unreadCount} />
        </LinkRowList>
      )}
      <ActivitySection mypage={mypage} />
      <MypageMenu showNotifications={!notificationsFirst} />
    </>
  );
}

/**
 * 登録すると並ぶマイページの見本
 * マイページ見本
 *
 * 記録が残らない人に、本物の部品で見出しとアクティビティを描いて見せる
 * （淡くして記録の案内を重ねるのは `MypageGate`）。言葉で項目を並べるより、
 * 自分の画面に何が並ぶかが一目で伝わる。値は架空（`useMypagePreviewSample`）。
 * 各機能の行（マイレコード・ランキング等）は入れない — 淡い行は押せないボタンに
 * 見え、絵としても何も伝えない。
 */
function MypagePreview() {
  const mypage = useMypagePreviewSample();
  return (
    <>
      <ProfileHeading mypage={mypage} />
      <ActivitySection mypage={mypage} />
    </>
  );
}

/** 直近のアクティビティの節（見出しと棒グラフ） */
function ActivitySection({
  mypage,
}: {
  readonly mypage: MobileMypageResponse;
}) {
  const t = useTranslations("mypage");
  return (
    <View style={styles.section}>
      <SectionTitle>{t("activityTitle")}</SectionTitle>
      <ActivityChart days={mypage.recentActivity} />
    </View>
  );
}

/**
 * マイページの各機能への行（web の `MyPageMenu` からアカウントを除き、
 * ランキングでの順位を足したもの。Pro プランは iOS だけ。理由は画面の TSDoc）
 *
 * @param showNotifications - 通知の行を出すか（未読があれば見出しの直下へ移すので出さない）
 */
function MypageMenu({
  showNotifications,
}: {
  readonly showNotifications: boolean;
}) {
  const colors = useColors();
  const t = useTranslations("mypage");
  const router = useRouter();
  return (
    <LinkRowList>
      <LinkRow
        testID="mypage-menu-challenges"
        title={t("cards.challenges.title")}
        description={t("cards.challenges.summary")}
        leading={
          <IconTile tone="brand">
            <ChartIcon
              size={20}
              color={iconTileForegroundColor("brand", colors)}
            />
          </IconTile>
        }
        onPress={() => router.push(MY_RECORD_PATH)}
      />
      <LinkRow
        testID="mypage-menu-weak-yaku"
        title={t("cards.weakYaku.title")}
        description={t("cards.weakYaku.summary")}
        leading={
          <IconTile tone="neutral">
            <LightbulbIcon
              size={20}
              color={iconTileForegroundColor("neutral", colors)}
            />
          </IconTile>
        }
        onPress={() => router.push(MYPAGE_WEAK_YAKU_PATH)}
      />
      <LinkRow
        testID="mypage-menu-ranks"
        title={t("cards.ranks.title")}
        description={t("cards.ranks.summary")}
        leading={
          <IconTile tone="neutral">
            <TrophyIcon
              size={20}
              color={iconTileForegroundColor("neutral", colors)}
            />
          </IconTile>
        }
        onPress={() => router.push(LEADERBOARD_PATH)}
      />
      {IAP_AVAILABLE && (
        <LinkRow
          testID="mypage-menu-plan"
          title={t("cards.plan.title")}
          description={t("cards.plan.summary")}
          leading={
            <IconTile tone="neutral">
              <StarIcon
                size={20}
                color={iconTileForegroundColor("neutral", colors)}
              />
            </IconTile>
          }
          onPress={() => router.push(MYPAGE_PLAN_PATH)}
        />
      )}
      {showNotifications && <NotificationsRow />}
    </LinkRowList>
  );
}

/**
 * 通知の行。未読があれば行末に件数を出す
 *
 * 説明は、開いた先に「あなた宛て」があるビルドと、お知らせだけのビルド
 * （`IAP_AVAILABLE` が false）で変える。
 *
 * @param unreadCount - 未読の件数（あなた宛ての通知 + お知らせ）
 */
function NotificationsRow({
  unreadCount = 0,
}: {
  readonly unreadCount?: number;
}) {
  const colors = useColors();
  const t = useTranslations("mypage");
  const tNotifications = useTranslations("notifications");
  const router = useRouter();
  return (
    <LinkRow
      testID="mypage-menu-notifications"
      title={t("cards.notifications.title")}
      description={t(
        IAP_AVAILABLE
          ? "cards.notifications.summary"
          : "cards.notifications.summaryAnnouncementsOnly",
      )}
      leading={
        <IconTile tone="neutral">
          <BellIcon
            size={20}
            color={iconTileForegroundColor("neutral", colors)}
          />
        </IconTile>
      }
      trailing={
        unreadCount > 0 ? <UnreadCountBadge count={unreadCount} /> : undefined
      }
      accessibilityLabel={
        unreadCount > 0
          ? tNotifications("bellUnread", { count: unreadCount })
          : undefined
      }
      onPress={() => router.push(MYPAGE_NOTIFICATIONS_PATH)}
    />
  );
}

/**
 * アカウントと設定の行（ログイン中だけ）。ログインを出せないビルドは
 * アカウントが無く設定にゲートが掛からないので、設定の行だけを出す。
 * ログインの状態を読んでいる間は同じ高さの形（`AccountEntriesSkeleton`）を出す
 */
function AccountEntries() {
  const colors = useColors();
  const t = useTranslations("nav");
  const tMypage = useTranslations("mypage");
  const router = useRouter();
  const { status } = useAuth();
  // 読み終えるまではログイン中の形を出す。出さないと行が後から現れて下を押し下げる
  if (status === "loading") return <AccountEntriesSkeleton />;
  if (status === "signedOut") return null;
  return (
    <LinkRowList>
      {status === "signedIn" && (
        <LinkRow
          testID="mypage-menu-account"
          title={tMypage("cards.account.title")}
          leading={
            <IconTile tone="neutral">
              <UserIcon
                size={20}
                color={iconTileForegroundColor("neutral", colors)}
              />
            </IconTile>
          }
          onPress={() => router.push(MYPAGE_ACCOUNT_PATH)}
        />
      )}
      <LinkRow
        testID="mypage-menu-settings"
        title={t("settings")}
        leading={
          <IconTile tone="neutral">
            <SettingsIcon
              size={20}
              color={iconTileForegroundColor("neutral", colors)}
            />
          </IconTile>
        }
        onPress={() => router.push(PREFERENCES_PATH)}
      />
    </LinkRowList>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 32,
  },
  section: {
    gap: 16,
  },
});
