import { StyleSheet, View } from "react-native";
import { useTranslations } from "use-intl";
import { RANK_SLUGS } from "@mahjong-scoring/features/ranks/registry";

import { SectionTitle } from "../components/section-title";
import {
  SkeletonBlock,
  SkeletonGroup,
  SkeletonText,
} from "../components/skeleton";
import { radius } from "../lib/theme";
import { useTheme } from "../lib/use-theme";
import { beltCardFrame } from "./belt-style";
import { RankHeadingSkeleton, RankStagesSkeleton } from "./rank-skeleton";

/**
 * 次の目標の級のカードで、開いた中身（段ごとの一覧と試験）が取る高さの目安
 *
 * 中身は級ごとに行の数が違うので本物と同じ決め方では組めない。画面ごと
 * 入れ替わる（下に押し下げる節が無い）ので、目安の高さで足りる。
 */
const EXPANDED_BODY_HEIGHT = 200;

/**
 * 道場の読み込み中（`useAccountProgress` の `pending` の間）
 * 道場スケルトン
 *
 * 進み具合を読む前に描くと、級を持つ人に「無級」のバーと 5 級の開いたカードを
 * 一瞬見せ、黒帯の人には読めた後で実戦練習の案内が差し込まれる。読み終える
 * までは本文をこの形に置き換える: 段級位のバー・次の目標の級の開いたカード・
 * 「点数計算・黒帯への道」の見出しと閉じた級カード（級の数だけ）。級カードは
 * 「次にやること」と同じ部品（`RankHeadingSkeleton` / `RankStagesSkeleton`）で組む。
 */
export function DojoSkeleton() {
  const t = useTranslations("dojo");
  const theme = useTheme();
  return (
    <View style={styles.page} testID="dojo-loading">
      <SkeletonGroup style={styles.page}>
        <View style={styles.bar}>
          <SkeletonText fontSize={16} fontWeight="700" width="40%" />
          <SkeletonBlock style={styles.track} />
          <SkeletonText fontSize={12} width="100%" />
        </View>
        <View style={[styles.card, beltCardFrame(undefined, theme)]}>
          <RankHeadingSkeleton />
          <RankStagesSkeleton />
          <SkeletonBlock style={styles.expandedBody} />
        </View>
      </SkeletonGroup>
      <View style={styles.section}>
        <SectionTitle>{t("journeyTitle")}</SectionTitle>
        <SkeletonGroup style={styles.section}>
          {RANK_SLUGS.map((slug) => (
            <View
              key={slug}
              style={[styles.card, beltCardFrame(undefined, theme)]}
            >
              <RankHeadingSkeleton />
              <RankStagesSkeleton />
            </View>
          ))}
        </SkeletonGroup>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // 道場の本文と同じ節の間隔
  page: {
    gap: 32,
  },
  section: {
    gap: 16,
  },
  bar: {
    gap: 8,
  },
  track: {
    height: 8,
    borderRadius: radius.full,
  },
  // RankJourneyCard と同じ余白（見出しと段の行の間は 12pt）
  card: {
    padding: 16,
    gap: 12,
  },
  expandedBody: {
    marginTop: 8,
    height: EXPANDED_BODY_HEIGHT,
  },
});
