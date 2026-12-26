import { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import type { MobileNotification } from "@mahjong-scoring/features/notifications/mobile-api";

import { LoadingIndicator } from "../components/load-state";
import { LoadMoreButton } from "../components/load-more-button";
import { LinkRowList } from "../components/link-row";
import { usePullToRefresh } from "../components/screen-refresh";
import { themed } from "../lib/use-theme";
import { useLoadMore } from "../lib/use-load-more";
import { MypageLoadFailed } from "../mypage/mypage-gate";
import { useMypageRead } from "../mypage/use-mypage-read";
import { NotificationRow } from "./notification-row";
import { fetchNotifications, markNotificationsRead } from "./notifications-api";
import { UnreadBar } from "./unread-bar";
import {
  noteAllNotificationsRead,
  noteNotificationRead,
  publishUnreadNotifications,
} from "./unread-notifications";

/** 同じ id の行を後ろから来た分だけ落とす（ページの境目のずれ） */
function uniqueById(
  items: readonly MobileNotification[],
): MobileNotification[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

/**
 * 通知の画面の「あなた宛て」（web の通知ページの同じタブ）
 * あなた宛ての通知
 *
 * ログイン中の本人に届いた通知を新しい順に並べる。いまの種別はすべて Pro プランの
 * 出来事（購入完了・期限切れ・運営からの付与・取り消し）で、App Store での購入・
 * 取り消しも web の Stripe と同じ通知になる。未読は太字 + 緑の点、文面は web と同じ
 * 辞書から引く。
 *
 * ページ送りの代わりに、末尾の「さらに読み込む」で次のページを下に足す（マイレコードの
 * 全履歴・お知らせと同じ）。画面に戻るたびに 1 ページ目から読み直す。読んでいる間に
 * 新しい通知が届くとページの境目がずれて同じ行がまた来るので、id で重ねない。
 *
 * 遷移先は web と同じ購入状況（アプリではプラン画面）。web にしか無い行き先（料金の
 * `/plan`・特商法・Stripe）へは送らない（`notificationHref`）。
 */
export function PersonalNotifications({ userId }: { readonly userId: string }) {
  const styles = useStyles();
  const t = useTranslations("notifications");
  // 1 ページ目を読むたびに、ホームのアバターのバッジと付与のカードにも載せる
  const { state, reload } = useMypageRead(
    useCallback(async () => {
      const result = await fetchNotifications(userId, 1);
      if (!("error" in result)) publishUnreadNotifications(userId, result);
      return result;
    }, [userId]),
  );
  usePullToRefresh(reload);
  const firstPage = state.kind === "loaded" ? state.value : undefined;
  const { items, hasMore, loading, error, loadMore } = useLoadMore(
    firstPage,
    (page: number) => fetchNotifications(userId, page),
  );
  // この画面で押して既読にした行。既読化の通信は待たずに遷移するので、
  // 戻ってきたときに読み直しが先に着いても未読に戻して見せない
  const [readHere, setReadHere] = useState<ReadonlySet<string>>(new Set());

  if (state.kind === "loading") return <LoadingIndicator />;
  if (state.kind === "failed")
    return <MypageLoadFailed message={t("loadFailed")} onRetry={reload} />;

  const rows = uniqueById(items);
  const isRead = (item: MobileNotification) =>
    item.readAt !== undefined || readHere.has(item.id);
  const readHereCount = rows.filter(
    (item) => item.readAt === undefined && readHere.has(item.id),
  ).length;
  const unreadCount = Math.max(0, state.value.unreadCount - readHereCount);

  const markRead = (id: string) => {
    setReadHere((prev) => new Set(prev).add(id));
    noteNotificationRead(userId, id);
    void markNotificationsRead(userId, { id });
  };

  const markAll = async () => {
    const result = await markNotificationsRead(userId, { all: true });
    if ("error" in result) return false;
    noteAllNotificationsRead(userId);
    void reload();
    return true;
  };

  return (
    <View style={styles.section}>
      <UnreadBar count={unreadCount} onMarkAll={markAll} />
      {rows.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{t("empty")}</Text>
          <Text style={styles.emptyHint}>{t("emptyHint")}</Text>
        </View>
      ) : (
        <LinkRowList>
          {rows.map((notification) => (
            <NotificationRow
              key={notification.id}
              notification={notification}
              read={isRead(notification)}
              onRead={() => markRead(notification.id)}
            />
          ))}
        </LinkRowList>
      )}
      {error !== undefined && <MypageLoadFailed message={t("loadFailed")} />}
      <LoadMoreButton
        hasMore={hasMore}
        loading={loading}
        onPress={loadMore}
        label={t("loadMore")}
        testID="notifications-more"
      />
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    section: {
      gap: 16,
    },
    empty: {
      gap: 8,
      paddingVertical: 32,
      alignItems: "center",
    },
    emptyTitle: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.foreground,
      textAlign: "center",
    },
    emptyHint: {
      fontSize: 15,
      lineHeight: 24,
      color: colors.surface500,
      textAlign: "center",
    },
  }),
);
