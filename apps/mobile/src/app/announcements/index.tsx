import { StyleSheet } from "react-native";
import { useTranslations } from "use-intl";
import { MOBILE_AD_SLOTS } from "@mahjong-scoring/features/ads/native-ad";

import { NativeAdRow } from "../../ads/native-ad-row";
import { useNativeAds } from "../../ads/use-native-ads";
import { AnnouncementList } from "../../announcements/announcement-list";
import { Screen } from "../../components/screen";

/**
 * お知らせ一覧
 *
 * @description
 * web の `/announcements`。公開中のお知らせを web と同じ並び（ピン留めが先、
 * その中と残りは公開日の新しい順）で並べ、末尾に広告の行を混ぜる（web と
 * 同じ位置）。
 *
 * web と違うもの: ページ送りの代わりに、末尾の「さらに読み込む」で次の
 * ページを下に足す（マイレコードの全履歴と同じ）。画面に戻るたびに
 * 1 ページ目から読み直す。英語の端末では英訳して公開した記事だけを並べる
 * （日本語の記事を英語の画面に混ぜない）。
 *
 * @flow ホームの「お知らせ」の「すべて見る」 → 一覧 → 各お知らせ
 */
export default function AnnouncementsScreen() {
  const t = useTranslations("announcements");
  const [ad] = useNativeAds(MOBILE_AD_SLOTS.announcementsIndex);
  return (
    <Screen title={t("pageTitle")} back contentStyle={styles.content}>
      <AnnouncementList
        title={t("listTitle")}
        trailingRow={ad !== undefined && <NativeAdRow creative={ad} />}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 32,
  },
});
