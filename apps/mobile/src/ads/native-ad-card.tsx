import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import type { NativeAdView } from "@mahjong-scoring/features/ads/native-ad";

import { Chip } from "../components/chip";
import { ChevronRightIcon } from "../components/icons/icons";
import {
  SkeletonBlock,
  SkeletonGroup,
  SkeletonText,
} from "../components/skeleton";
import { radius } from "../lib/theme";
import { themed, useColors } from "../lib/use-theme";
import { linkCardStyle } from "../lib/link-card-styles";
import { nativeAdAccessibilityLabel, openNativeAd } from "./open-native-ad";
import { isNativeAdPlaceholder } from "./use-native-ads";
import {
  CardVisualBand,
  CardVisualHand,
} from "../practice/components/practice-card-visual";

/**
 * カード型のネイティブ広告（web の `NativeAdCard`）
 * 広告カード
 *
 * 練習一覧の練習カード（`PracticeCard`）と同じ骨格 — 細枠の白いカード、
 * 左上にタイトル、右上に添え物（段級位の代わりに「PR」）、右下に行き先の
 * 文言 — で描く。一覧に混ざったときに 1 枚だけ別の形にならないように。
 * 手牌を持つ広告は練習カードと同じ緑の帯に手牌を並べ、持たない広告は
 * 画像（書影など）か絵文字を左に置く。リンクは OS に開かせる（{@link openNativeAd}）。
 *
 * 読み込み中の印（`useNativeAds` の `NATIVE_AD_PLACEHOLDER`）を受け取ると、
 * 同じ高さのスケルトン（{@link NativeAdCardSkeleton}）を描く。
 */
export function NativeAdCard({
  creative,
}: {
  readonly creative: NativeAdView;
}) {
  if (isNativeAdPlaceholder(creative)) return <NativeAdCardSkeleton />;
  return <NativeAdCardContent creative={creative} />;
}

function NativeAdCardContent({
  creative,
}: {
  readonly creative: NativeAdView;
}) {
  const colors = useColors();
  const styles = useStyles();
  const t = useTranslations("nativeAd");

  return (
    <Pressable
      onPress={() => openNativeAd(creative.href)}
      accessibilityRole="link"
      accessibilityLabel={nativeAdAccessibilityLabel(t("badgeLabel"), creative)}
      testID={`native-ad-${creative.id}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.header}>
        <Text style={styles.title}>{creative.title}</Text>
        {/* 広告であることはこの表記だけが伝える（景品表示法のステルスマーケティング規制） */}
        <Chip tone="neutral">{t("badge")}</Chip>
      </View>
      {creative.hand !== undefined ? (
        <>
          <CardVisualBand>
            <CardVisualHand tiles={creative.hand} />
          </CardVisualBand>
          {creative.description !== undefined && (
            <Text style={styles.description}>{creative.description}</Text>
          )}
        </>
      ) : (
        <View style={styles.body}>
          <CreativeVisual creative={creative} />
          {creative.description !== undefined && (
            <Text style={[styles.description, styles.bodyText]}>
              {creative.description}
            </Text>
          )}
        </View>
      )}
      <View style={styles.footer}>
        <Text style={styles.cta}>{t("cta")}</Text>
        <ChevronRightIcon size={16} color={colors.action} />
      </View>
    </Pressable>
  );
}

/** 手牌を持たない広告の左の見た目。画像があれば画像、無ければ絵文字 */
function CreativeVisual({ creative }: { readonly creative: NativeAdView }) {
  const styles = useStyles();
  if (creative.imageUrl !== undefined) {
    return (
      <Image
        source={{ uri: creative.imageUrl }}
        accessibilityLabel={creative.imageAlt}
        accessibilityIgnoresInvertColors
        resizeMode="contain"
        style={styles.visual}
      />
    );
  }
  return (
    <View
      style={[styles.visual, styles.iconBox]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Text style={styles.icon}>{creative.icon}</Text>
    </View>
  );
}

/**
 * 広告カードの読み込み中の形
 *
 * 本物と同じ骨格（`linkCardStyle` の枠・余白・間隔）に、題名の帯と「PR」の
 * チップ（24pt）・80pt の見た目（帯も画像も 80pt）と説明 2 行（15pt / 24pt）・
 * 行き先の文言（14pt）を置く。説明が 3 行までなら見た目の 80pt が高さを
 * 決めるので、本物の広告と同じ高さになる。
 */
function NativeAdCardSkeleton() {
  const styles = useStyles();
  return (
    <SkeletonGroup style={styles.card} testID="native-ad-loading">
      <View style={styles.header}>
        <SkeletonText fontSize={16} fontWeight="700" width="60%" />
        <SkeletonBlock style={styles.skeletonChip} />
      </View>
      <View style={styles.body}>
        <SkeletonBlock style={styles.visual} />
        <View style={[styles.bodyText, styles.skeletonLines]}>
          <SkeletonText fontSize={15} lineHeight={24} width="100%" />
          <SkeletonText fontSize={15} lineHeight={24} width="70%" />
        </View>
      </View>
      <View style={styles.footer}>
        <SkeletonText fontSize={14} fontWeight="600" width={80} />
      </View>
    </SkeletonGroup>
  );
}

const useStyles = themed((colors) => {
  const linkCard = linkCardStyle(colors);
  return StyleSheet.create({
    card: linkCard.card,
    pressed: linkCard.pressed,
    header: linkCard.header,
    title: linkCard.title,
    body: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 16,
    },
    bodyText: {
      flex: 1,
    },
    description: {
      fontSize: 15,
      lineHeight: 24,
      color: colors.surface600,
    },
    visual: {
      width: 80,
      height: 80,
    },
    iconBox: {
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radius.lg,
      backgroundColor: colors.surface50,
    },
    icon: {
      fontSize: 36,
    },
    // 帯の行の間に文字の行間ぶんの隙間を見せる
    skeletonLines: {
      gap: 4,
    },
    // 「PR」の Chip と同じ高さ・角丸
    skeletonChip: {
      width: 32,
      height: 24,
      borderRadius: radius.md,
    },
    footer: linkCard.footer,
    cta: linkCard.footerLabel,
  });
});
