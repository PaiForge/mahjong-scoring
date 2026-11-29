import { Image, StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import type { NativeAdView } from "@mahjong-scoring/features/ads/native-ad";

import { Chip } from "../components/chip";
import { LinkRow } from "../components/link-row";
import {
  SkeletonBlock,
  SkeletonGroup,
  SkeletonText,
} from "../components/skeleton";
import { radius } from "../lib/theme";
import { nativeAdAccessibilityLabel, openNativeAd } from "./open-native-ad";
import { isNativeAdPlaceholder } from "./use-native-ads";

/**
 * 行リンク型のネイティブ広告（web の `NativeAdRow`）
 * 広告行
 *
 * `LinkRow` そのもので描き、`LinkRowList` の中にそのまま 1 行として入る。
 * 枠・余白・区切りを `LinkRow` と共有しているため、周りの行と高さがずれない。
 * 行頭は画像（書影など）か絵文字、行末の印の位置に「PR」を置く — 広告で
 * あることはこの表記だけが伝える（景品表示法のステルスマーケティング規制）。
 * リンクは OS に開かせる（{@link openNativeAd}）。
 *
 * 読み込み中の印（`useNativeAds` の `NATIVE_AD_PLACEHOLDER`）を受け取ると、
 * 同じ高さのスケルトン（{@link NativeAdRowSkeleton}）を描く。
 */
export function NativeAdRow({ creative }: { readonly creative: NativeAdView }) {
  if (isNativeAdPlaceholder(creative)) return <NativeAdRowSkeleton />;
  return <NativeAdRowContent creative={creative} />;
}

function NativeAdRowContent({ creative }: { readonly creative: NativeAdView }) {
  const t = useTranslations("nativeAd");

  return (
    <LinkRow
      onPress={() => openNativeAd(creative.href)}
      accessibilityLabel={nativeAdAccessibilityLabel(t("badgeLabel"), creative)}
      title={creative.title}
      description={creative.description}
      leading={
        creative.imageUrl !== undefined ? (
          <Image
            source={{ uri: creative.imageUrl }}
            accessibilityIgnoresInvertColors
            resizeMode="contain"
            style={styles.image}
          />
        ) : (
          <Text
            style={styles.icon}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {creative.icon}
          </Text>
        )
      }
      trailing={<Chip tone="neutral">{t("badge")}</Chip>}
    />
  );
}

/**
 * 広告行の読み込み中の形
 *
 * 本物の `LinkRow` を空の文字で描き、その中に灰色の形を置く。`LinkRow` の
 * 余白は置かれた `LinkRowList` が枠を持つか（`inset`）で変わり、その判定は
 * `LinkRow` の中にしか無いので、寸法を写さず `LinkRow` 自身に決めさせる。
 * 行の高さは本文（題名 15pt + 説明 13pt / 18pt。空白 1 文字で行を立てる）と
 * 行頭の 40pt の画像のどちらか高い方で、本物の広告行（書影 + 題名 + 説明）と
 * 同じになる。灰色の題名・説明の帯は本文の欄が空白しか描かないため、行頭の
 * 欄に画像と並べて置く（高さは本文の欄と同じ文字の大きさで揃う）。
 * 押しても何もしない（`pointerEvents="none"`）。読み上げは `SkeletonGroup` が
 * 「読み込み中」の 1 要素にまとめる。
 */
function NativeAdRowSkeleton() {
  return (
    <View pointerEvents="none" testID="native-ad-loading">
      <SkeletonGroup>
        <LinkRow
          onPress={noop}
          title=" "
          description=" "
          leading={
            <View style={styles.skeletonLeading}>
              <SkeletonBlock style={styles.image} />
              <View style={styles.skeletonLines}>
                <SkeletonText fontSize={15} fontWeight="600" width="100%" />
                <SkeletonText
                  fontSize={13}
                  lineHeight={18}
                  width="70%"
                  style={styles.skeletonDescription}
                />
              </View>
            </View>
          }
          trailing={<SkeletonBlock style={styles.skeletonChip} />}
        />
      </SkeletonGroup>
    </View>
  );
}

function noop(): void {}

const styles = StyleSheet.create({
  skeletonLeading: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  skeletonLines: {
    width: 160,
  },
  // LinkRow の説明と同じ題名との間
  skeletonDescription: {
    marginTop: 2,
  },
  // 「PR」の Chip と同じ高さ・角丸
  skeletonChip: {
    width: 32,
    height: 24,
    borderRadius: radius.md,
  },
  image: {
    width: 40,
    height: 40,
  },
  icon: {
    fontSize: 16,
  },
});
