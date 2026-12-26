import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import {
  DEFAULT_NOTIFICATION_TAB,
  NOTIFICATION_TABS,
  type NotificationTab,
} from "@mahjong-scoring/features/notifications/tabs";

import { IAP_AVAILABLE } from "../../billing/iap-availability";
import { Screen } from "../../components/screen";
import { ToggleGroup, toggleLabelColor } from "../../components/toggle-group";
import { UnreadDot } from "../../components/unread-dot";
import { useColors } from "../../lib/use-theme";
import { MypageGate } from "../../mypage/mypage-gate";
import { AnnouncementNotifications } from "../../notifications/announcement-notifications";
import { PersonalNotifications } from "../../notifications/personal-notifications";
import { useReadUnreadAnnouncements } from "../../notifications/use-read-unread-announcements";
import { useUnreadAnnouncements } from "../../notifications/unread-announcements";
import { useUnreadNotifications } from "../../notifications/unread-notifications";

/**
 * 通知
 *
 * @description
 * web の通知（`/mypage/notifications`）と同じ 2 つのタブ。「あなた宛て」は本人に
 * 届いた通知（`PersonalNotifications`）、「お知らせ」は運営からのお知らせの一覧に
 * 未読の印を重ねたもの（`AnnouncementNotifications`）。未読のある側のタブに点が付く。
 *
 * いつも「あなた宛て」で開く。未読のある側で開くと、同じ入口が開くたびに違う場所へ
 * つながる。タブの切り替えは画面の中の状態で、履歴に積まない（戻るでマイページへ帰る）。
 * もう片方のタブも描いたまま隠し、切り替えるたびに読み込み中へ戻さない。
 *
 * Android はタブを出さず、お知らせだけを並べる — Pro を扱わず、「あなた宛て」の中身が
 * すべて Pro の出来事のため（分岐は `IAP_AVAILABLE`）。
 *
 * ゲストとユーザー名を決めていない人には、マイページと同じく記録の案内を出す
 * （お知らせはホームと `/announcements` で誰でも読める）。
 *
 * web と違うもの: 一覧のページ送りは末尾の「さらに読み込む」、「すべて既読にする」に
 * 失敗したときはトーストの代わりにボタンの下へ理由を出す（理由は各タブの部品）。
 *
 * @flow
 * 1. マイページの「通知」の行から開く（未読があれば行に件数が出る）
 * 2. 「あなた宛て」の行を押すと既読になり、プラン画面へ
 * 3. 「お知らせ」の行を押すとお知らせのシートが開き、既読になる
 * 4. 「すべて既読にする」で、見えているタブの未読をまとめて既読に
 */
export default function NotificationsScreen() {
  const t = useTranslations("notifications");
  return (
    <Screen title={t("pageTitle")} back contentStyle={styles.content}>
      <MypageGate>{(userId) => <Notifications userId={userId} />}</MypageGate>
    </Screen>
  );
}

function Notifications({ userId }: { readonly userId: string }) {
  useReadUnreadAnnouncements(userId);
  return IAP_AVAILABLE ? (
    <NotificationTabs userId={userId} />
  ) : (
    <AnnouncementNotifications userId={userId} />
  );
}

function NotificationTabs({ userId }: { readonly userId: string }) {
  const t = useTranslations("notifications");
  const [selected, setSelected] = useState<NotificationTab>(
    DEFAULT_NOTIFICATION_TAB,
  );
  const personalUnread = useUnreadNotifications(userId)?.unreadCount ?? 0;
  const unreadAnnouncements = useUnreadAnnouncements(userId);
  const hasUnread: Readonly<Record<NotificationTab, boolean>> = {
    personal: personalUnread > 0,
    announcements: unreadAnnouncements.length > 0,
  };

  return (
    <View style={styles.tabs}>
      <ToggleGroup
        fill
        size="lg"
        testID="notifications-tab"
        accessibilityLabel={t("tabs.label")}
        groups={[
          NOTIFICATION_TABS.map((tab) => ({
            value: tab,
            label: (
              <TabLabel
                tab={tab}
                isActive={tab === selected}
                unread={hasUnread[tab]}
              />
            ),
          })),
        ]}
        selected={selected}
        onSelect={setSelected}
      />
      <View style={selected !== "personal" && styles.hidden}>
        <PersonalNotifications userId={userId} />
      </View>
      <View style={selected !== "announcements" && styles.hidden}>
        <AnnouncementNotifications userId={userId} />
      </View>
    </View>
  );
}

/** タブの文言。未読があれば右に点を添え、読み上げにも「未読」を足す */
function TabLabel({
  tab,
  isActive,
  unread,
}: {
  readonly tab: NotificationTab;
  readonly isActive: boolean;
  readonly unread: boolean;
}) {
  const colors = useColors();
  const t = useTranslations("notifications");
  const tCommon = useTranslations("common");
  // 例: notifications.tabs.personal
  const label = t(`tabs.${tab}`);
  return (
    <View style={styles.tabLabel}>
      <Text
        style={[styles.tabText, { color: toggleLabelColor(isActive, colors) }]}
        accessibilityLabel={
          unread ? [label, t("unread")].join(tCommon("listSeparator")) : label
        }
      >
        {label}
      </Text>
      {unread && (
        <UnreadDot color={isActive ? colors.selectedForeground : undefined} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 32,
  },
  tabs: {
    gap: 16,
  },
  hidden: {
    display: "none",
  },
  tabLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  // `ToggleGroup` の lg の文言と同じ大きさ
  tabText: {
    fontSize: 14,
    fontWeight: "700",
  },
});
