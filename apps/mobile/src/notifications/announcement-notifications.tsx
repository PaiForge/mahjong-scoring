import { StyleSheet, View } from "react-native";

import { AnnouncementList } from "../announcements/announcement-list";
import { useAppLocale } from "../lib/use-app-locale";
import { markNotificationsRead } from "./notifications-api";
import { UnreadBar } from "./unread-bar";
import {
  noteAllAnnouncementsRead,
  useUnreadAnnouncements,
} from "./unread-announcements";

/**
 * 通知の画面の「お知らせ」（web の通知ページの同じタブ）
 * 通知のお知らせ
 *
 * お知らせの一覧（`/announcements`）と同じ記事を同じ並びで出し、まだ読んでいない
 * ものに未読の印を重ねる。届いた未読だけを並べない — 未読を付けずに公開した
 * お知らせと、登録する前のお知らせが抜けるため。広告の行は一覧だけに出す（web と同じ）。
 *
 * 既読になるのはお知らせを開いたとき（`mark-announcement-read.ts`）で、行を押した
 * ときではない。未読を読むのは画面の側（`useReadUnreadAnnouncements`）。
 */
export function AnnouncementNotifications({
  userId,
}: {
  readonly userId: string;
}) {
  const locale = useAppLocale();
  const unreadSlugs = useUnreadAnnouncements(userId);

  const markAll = async () => {
    const result = await markNotificationsRead(userId, {
      allAnnouncements: true,
      locale,
    });
    if ("error" in result) return false;
    noteAllAnnouncementsRead(userId);
    return true;
  };

  return (
    <View style={styles.section}>
      <UnreadBar count={unreadSlugs.length} onMarkAll={markAll} />
      <AnnouncementList unreadSlugs={unreadSlugs} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 16,
  },
});
