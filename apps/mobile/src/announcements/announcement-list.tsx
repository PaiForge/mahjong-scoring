import { useCallback, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";

import { LoadFailed, LoadingIndicator } from "../components/load-state";
import { LoadMoreButton } from "../components/load-more-button";
import { LinkRowList } from "../components/link-row";
import { SectionTitle } from "../components/section-title";
import { usePullToRefresh } from "../components/screen-refresh";
import { themed } from "../lib/use-theme";
import { useAppLocale } from "../lib/use-app-locale";
import { useFocusRead } from "../lib/use-focus-read";
import { useLoadMore } from "../lib/use-load-more";
import { AnnouncementRow } from "./announcement-rows";
import { fetchAnnouncements } from "./announcements-api";

/**
 * 公開中のお知らせの一覧（読み込み・行・「さらに読み込む」）
 * お知らせ一覧
 *
 * お知らせの画面（`/announcements`）と、通知の画面の「お知らせ」が使う。画面に戻る
 * たびに 1 ページ目から読み直す。
 *
 * @param title - 一覧の見出し。タブや画面の題名が同じことを言う場所では渡さない
 * @param trailingRow - 末尾に混ぜる行（広告）
 * @param unreadSlugs - まだ読んでいないお知らせの slug。渡すと未読の行だけを太字にし、
 *   行末に緑の点を置く。渡さなければ未読を区別しない
 */
export function AnnouncementList({
  title,
  trailingRow,
  unreadSlugs,
}: {
  readonly title?: string;
  readonly trailingRow?: ReactNode;
  readonly unreadSlugs?: readonly string[];
}) {
  const styles = useStyles();
  const t = useTranslations("announcements");
  const locale = useAppLocale();
  const { state, reload } = useFocusRead(
    useCallback(() => fetchAnnouncements(1, locale), [locale]),
  );
  usePullToRefresh(reload);
  const firstPage = state.kind === "loaded" ? state.value : undefined;
  const fetchPage = useCallback(
    (page: number) => fetchAnnouncements(page, locale),
    [locale],
  );
  const { items, hasMore, loading, error, loadMore } = useLoadMore(
    firstPage,
    fetchPage,
  );

  if (state.kind === "loading") return <LoadingIndicator />;
  if (state.kind === "failed")
    return (
      <LoadFailed
        message={t("loadFailed")}
        retry={{ label: t("retry"), onPress: reload }}
      />
    );

  return (
    <View style={styles.section}>
      {title !== undefined && <SectionTitle>{title}</SectionTitle>}
      {items.length === 0 ? (
        <Text style={styles.empty}>{t("empty")}</Text>
      ) : (
        <LinkRowList>
          {items.map((announcement) => (
            <AnnouncementRow
              key={announcement.slug}
              announcement={announcement}
              unread={unreadSlugs?.includes(announcement.slug)}
            />
          ))}
          {trailingRow}
        </LinkRowList>
      )}
      {error !== undefined && <LoadFailed message={t("loadFailed")} />}
      <LoadMoreButton
        hasMore={hasMore}
        loading={loading}
        onPress={loadMore}
        label={t("loadMore")}
        testID="announcements-more"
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
      fontSize: 15,
      color: colors.mutedForeground,
    },
  }),
);
