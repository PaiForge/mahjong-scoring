import { StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useTranslations } from "use-intl";
import { PRACTICE_PATH } from "@mahjong-scoring/features/routes";
import { MOBILE_AD_SLOTS } from "@mahjong-scoring/features/ads/native-ad";
import { menuTypeToSlug } from "@mahjong-scoring/features/practice-menu-types";
import { resolveRankStatus } from "@mahjong-scoring/features/ranks/rank-status";
import { rankBySlug } from "@mahjong-scoring/features/ranks/registry";

import { NativeAdRow } from "../../../ads/native-ad-row";
import { useNativeAds } from "../../../ads/use-native-ads";
import { LinkRowList } from "../../../components/link-row";
import { SheetScreen } from "../../../components/sheet-screen";
import { SectionTitle } from "../../../components/section-title";
import { TextLink } from "../../../components/text-link";
import { BeltBadge } from "../../../dojo/belt-badge";
import { beltCardFrame } from "../../../dojo/belt-style";
import {
  ChapterTocList,
  CurriculumTocLink,
} from "../../../dojo/chapter-toc-list";
import { ExamCtaCard } from "../../../dojo/exam-cta-card";
import { RankStatusBadge } from "../../../dojo/rank-status-badge";
import { useGoToTab } from "../../../hooks/use-go-to-tab";
import { SkeletonBlock, SkeletonGroup } from "../../../components/skeleton";
import { useAccountProgress } from "../../../records/use-account-progress";
import { radius } from "../../../lib/theme";
import { themed, useTheme } from "../../../lib/use-theme";

/**
 * 段級位の詳細
 *
 * @description
 * 1 つの級について、合格基準・取得状態・受験前に取り組むレッスン（完了の
 * 印付き）・試験への導線を 1 画面で示す（web の級の詳細と同じ並び）。
 * 取得状態はログイン中ならサーバーの段級位から、ゲストは無級から見たもの
 * （5級が「次の目標」、それより上は「未取得」）。高さを選べるシート
 * （`SheetScreen`）で出し、道場の上で読んで閉じる。レッスン・試験の説明へ
 * 進むときはシートを閉じてから積む（`ChapterTocList`・`ExamCtaCard` が
 * `useOpenFromModal` で開く）。
 *
 * @flow
 * 1. 道場の級カードの級名から遷移する
 * 2. 前提のレッスンに取り組む（完了の印が進捗を示す）
 * 3. 試験の説明画面へ進み、本番か模試を受ける
 */
export default function RankDetailPage() {
  const styles = useStyles();
  const theme = useTheme();
  const { slug: param } = useLocalSearchParams<{ slug: string }>();
  const t = useTranslations("dojo");
  const tRanks = useTranslations("ranks");
  const { input, pending } = useAccountProgress();
  // 読み終えるまでは完了の印を出さない（空の記録の「未完了」を一瞬見せない）
  const completedSlugs = pending
    ? NO_COMPLETED_LESSONS
    : input.completedLessonSlugs;
  const [ad] = useNativeAds(MOBILE_AD_SLOTS.rankDetail);
  const rank = typeof param === "string" ? rankBySlug(param) : undefined;

  if (rank === undefined) return <RankNotFound />;

  const hasChapters = rank.learnChapterSlugs.length > 0;

  return (
    <SheetScreen
      title={tRanks(`names.${rank.slug}`)}
      contentStyle={styles.content}
    >
      {/* 上端の帯は帯色。級名は見出しが持つので、ここは帯・取得状態・合格基準だけ */}
      <View style={[styles.summary, beltCardFrame(rank.slug, theme)]}>
        <BeltBadge slug={rank.slug} size="lg" />
        <View style={styles.summaryBody}>
          <View style={styles.statusRow}>
            {pending ? (
              // 取得状態の pill（Chip。高さ 24pt）と同じ大きさの枠。空の記録で描くと
              // 取得済みの級にも「未取得」を一瞬見せる
              <SkeletonGroup>
                <SkeletonBlock style={styles.statusSkeleton} />
              </SkeletonGroup>
            ) : (
              <RankStatusBadge
                status={resolveRankStatus(rank.slug, input.achievedRankSlugs)}
              />
            )}
          </View>
          <Text style={styles.criterion}>
            <Text style={styles.criterionLabel}>
              {tRanks("examCta.criterionLabel")}:{" "}
            </Text>
            {tRanks(`criteria.${rank.slug}`)}
          </Text>
        </View>
      </View>

      {/* 前提のレッスンを持たない級では節ごと出さない */}
      {hasChapters && (
        <View style={styles.section}>
          <SectionTitle>{t("chaptersTitle")}</SectionTitle>
          <ChapterTocList
            slugs={rank.learnChapterSlugs}
            completedSlugs={completedSlugs}
          />
          <CurriculumTocLink />
        </View>
      )}

      {/* 広告は前提のレッスンの目次の下に枠なしの 1 行で置く。目次を持たない級
          では置かない — 帯のカードと試験の案内しかない短い画面で、その間に
          挟まると広告が主役になる（web と同じ） */}
      {hasChapters && ad !== undefined && (
        <LinkRowList inset>
          <NativeAdRow creative={ad} />
        </LinkRowList>
      )}

      <ExamCtaCard
        slug={menuTypeToSlug(rank.exam.menuType)}
        lead={
          hasChapters ? t("examLead") : t("rankDetail.examLeadWithoutChapters")
        }
      />
    </SheetScreen>
  );
}

/**
 * 級が見つからない（未知の slug）
 *
 * 練習が見つからないときの画面（`PracticeNotFoundScreen`）と同じ文言と行き先を、
 * シートの枠で出す。あちらは OS のヘッダーに見出しと戻るを載せる `Screen` で、
 * ヘッダーを持たないシートでは見出しも閉じるも出ないため。
 */
function RankNotFound() {
  const styles = useStyles();
  const t = useTranslations("challenge");
  const tn = useTranslations("notFound");
  const goToTab = useGoToTab();
  return (
    <SheetScreen title={tn("title")}>
      <Text style={styles.notFoundText}>{tn("description")}</Text>
      <TextLink onPress={() => goToTab(PRACTICE_PATH)}>
        {t("backToList")}
      </TextLink>
    </SheetScreen>
  );
}

const NO_COMPLETED_LESSONS: ReadonlySet<string> = new Set();

const useStyles = themed((colors) =>
  StyleSheet.create({
    statusSkeleton: {
      width: 64,
      height: 24,
      borderRadius: radius.md,
    },
    content: {
      gap: 32,
    },
    summary: {
      flexDirection: "row",
      alignItems: "center",
      gap: 16,
      padding: 20,
    },
    summaryBody: {
      flex: 1,
      minWidth: 0,
      gap: 8,
    },
    statusRow: {
      flexDirection: "row",
    },
    criterion: {
      fontSize: 14,
      color: colors.surface700,
    },
    criterionLabel: {
      fontWeight: "700",
    },
    section: {
      gap: 16,
    },
    notFoundText: {
      fontSize: 14,
      color: colors.surface500,
      textAlign: "center",
    },
  }),
);
