import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useTimeZone, useTranslations } from "use-intl";
import type { MobileAnnouncementSummary } from "@mahjong-scoring/features/announcements/mobile-api";
import {
  ANNOUNCEMENT_LIST_DATE_OPTIONS,
  formatPublishedDate,
} from "@mahjong-scoring/features/announcements/format";
import { announcementHref } from "@mahjong-scoring/features/routes";

import { Chip } from "../components/chip";
import { LinkRow } from "../components/link-row";
import { UnreadDot } from "../components/unread-dot";
import { useAppLocale } from "../lib/use-app-locale";

/**
 * お知らせ 1 行（web の `AnnouncementTextList` の 1 行）
 * お知らせ行
 *
 * `LinkRowList` の中に並べる。web は日付を題名の前に置くが、狭い画面では
 * 題名を先に読ませ、日付は題名の下に添える（ネイティブの一覧の定石）。
 * ピン留めは行末の印。
 *
 * @param unread - まだ読んでいないか。true は題名を太字にして行末に緑の点を置き、
 *   false は題名を太字にしない（通知の行と同じ）。省略は未読を区別しない一覧
 *   （ホーム・`/announcements`）で、すべて同じ太さで並べる
 */
export function AnnouncementRow({
  announcement,
  unread,
}: {
  readonly announcement: MobileAnnouncementSummary;
  readonly unread?: boolean;
}) {
  const t = useTranslations("announcements");
  const tNotifications = useTranslations("notifications");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const locale = useAppLocale();
  const timeZone = useTimeZone();
  const date = formatPublishedDate(
    announcement.publishedAt ?? null,
    locale,
    // 日付は端末のタイムゾーンではなく辞書の Provider のもの（日本時間）で数える
    { ...ANNOUNCEMENT_LIST_DATE_OPTIONS, timeZone },
  );
  const pinned = announcement.pinned ? t("pinned") : undefined;
  return (
    <LinkRow
      onPress={() => router.push(announcementHref(announcement.slug))}
      title={announcement.title}
      description={date}
      plainTitle={unread === false}
      accessibilityLabel={
        unread === true
          ? [tNotifications("unread"), announcement.title, date, pinned]
              .filter((part) => part !== undefined)
              .join(tCommon("listSeparator"))
          : undefined
      }
      trailing={
        pinned !== undefined || unread === true ? (
          <View style={styles.marks}>
            {pinned !== undefined && <Chip tone="primary">{pinned}</Chip>}
            {unread === true && <UnreadDot />}
          </View>
        ) : undefined
      }
      testID={`announcement-${announcement.slug}`}
    />
  );
}

const styles = StyleSheet.create({
  marks: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
});
