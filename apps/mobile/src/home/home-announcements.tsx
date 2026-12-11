import { useCallback } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslations } from "use-intl";
import { HOME_ANNOUNCEMENTS_LIMIT } from "@mahjong-scoring/features/announcements/listing";
import { ANNOUNCEMENTS_PATH } from "@mahjong-scoring/features/routes";

import { AnnouncementRow } from "../announcements/announcement-rows";
import { fetchAnnouncements } from "../announcements/announcements-api";
import { LinkRowList } from "../components/link-row";
import { SectionTitle } from "../components/section-title";
import { TextLink } from "../components/text-link";
import { useAppLocale } from "../lib/use-app-locale";
import { useFocusRead } from "../lib/use-focus-read";

/**
 * ホームのお知らせの節（web のダッシュボードの `HomeAnnouncements`）
 * お知らせ（ホーム）
 *
 * 一覧の 1 ページ目の先頭を数件だけ出す（並びは一覧と同じでピン留めが先）。
 * 読み込み中・読めなかったとき・0 件のときは節ごと出さない — ホームの主役は
 * 「次にやること」で、出せる情報の無い見出しと「ありません」の案内に場所を
 * 取らせない（一覧の画面 `/announcements` は 0 件の案内を出す）。英語の端末では
 * 英訳して公開した記事だけを出すので、英訳が無ければ節ごと消える。
 */
export function HomeAnnouncements() {
  const t = useTranslations("announcements");
  const router = useRouter();
  const locale = useAppLocale();
  const { state } = useFocusRead(
    useCallback(() => fetchAnnouncements(1, locale), [locale]),
  );
  if (state.kind !== "loaded") return null;
  const items = state.value.items.slice(0, HOME_ANNOUNCEMENTS_LIMIT);
  if (items.length === 0) return null;

  return (
    <View style={styles.section}>
      <SectionTitle>{t("pageTitle")}</SectionTitle>
      <LinkRowList>
        {items.map((announcement) => (
          <AnnouncementRow
            key={announcement.slug}
            announcement={announcement}
          />
        ))}
      </LinkRowList>
      <View style={styles.viewAll}>
        <TextLink
          testID="home-announcements-all"
          onPress={() => router.push(ANNOUNCEMENTS_PATH)}
        >
          {t("viewAll")}
        </TextLink>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 16,
  },
  viewAll: {
    alignItems: "flex-end",
  },
});
