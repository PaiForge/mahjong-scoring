import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslations } from "use-intl";
import type { Journey } from "@mahjong-scoring/features/journey/journey";
import {
  journeyStepHref,
  journeyStepTitle,
} from "@mahjong-scoring/features/journey/journey-step";
import { listedPracticeRanks } from "@mahjong-scoring/features/practice/rank-practices";

import { SectionTitle } from "../components/section-title";
import {
  SkeletonBlock,
  SkeletonGroup,
  SkeletonText,
} from "../components/skeleton";
import { TextLink } from "../components/text-link";
import { BeltButton } from "../dojo/belt-button";
import { beltCardFrame } from "../dojo/belt-style";
import { RankHeading } from "../dojo/rank-heading";
import { RankStageProgress } from "../dojo/rank-stage-progress";
import { colors, radius } from "../lib/theme";
import {
  PRACTICE_PATH,
  practiceListHrefForRank,
} from "@mahjong-scoring/features/routes";

/**
 * ホームの「次にやること」（web の `NextStepSection`）
 * 次にやること
 *
 * 黒帯への道（`buildJourney`）が決めた今やること 1 つを、次に取る級の帯色で
 * 縁取ったカードに出す。級の見出し → 進み具合（学ぶ・練習する・試験）→
 * 対象の名前を含むボタン → 「自分で練習を選ぶ」の順で、文言と行き先は web と
 * 同じもの（features の `journey-step`、辞書の `dashboard.nextStep`）。
 *
 * 枠は道場の級カードと同じ細枠 + 上端の帯色の帯（web と同じ）。
 *
 * 全級取得済み（`nextStep` が無い）なら何も描画しない。そのときホームは
 * 代わりに「レッスンの続き」「おすすめの練習」を出す（web と同じ）。
 */
export function NextStepCard({ journey }: { readonly journey: Journey }) {
  const t = useTranslations("dashboard.nextStep");
  const tAll = useTranslations();
  const router = useRouter();
  const { current, nextStep, isFresh } = journey;
  if (current === undefined || nextStep === undefined) return undefined;

  const rankSlug = current.rank.slug;
  const title = journeyStepTitle(nextStep, tAll);
  // 例: dashboard.nextStep.steps.lesson.cta（完成形のキーで grep したときにここへ着地させるための例）
  const ctaKey =
    nextStep.kind === "lesson" && isFresh
      ? "lesson.firstCta"
      : `${nextStep.kind}.cta`;

  return (
    <View style={styles.section}>
      <SectionTitle>{t("title")}</SectionTitle>
      <View style={[styles.card, beltCardFrame(rankSlug)]}>
        <RankHeading rankSlug={rankSlug} status={current.status} />
        <RankStageProgress journey={current} isCurrentRank />
        <View style={styles.actions}>
          <BeltButton
            slug={rankSlug}
            onPress={() => router.push(journeyStepHref(nextStep))}
          >
            {t(`steps.${ctaKey}`, { title })}
          </BeltButton>
          {/* 目標の級で絞った練習一覧へ。一覧に並ぶ練習を持たない級だけ絞らない（web と同じ） */}
          <TextLink
            onPress={() =>
              router.push(
                listedPracticeRanks().includes(rankSlug)
                  ? practiceListHrefForRank(rankSlug)
                  : PRACTICE_PATH,
              )
            }
          >
            {t("choosePractice")}
          </TextLink>
        </View>
      </View>
    </View>
  );
}

/** 進み具合の段の数（学ぶ・練習する・試験） */
const STAGE_COUNT = 3;

/**
 * 「次にやること」の読み込み中（`useAccountProgress` の `pending` の間）
 * 次にやることスケルトン
 *
 * 進み具合を読み終える前に `buildJourney` の案内を出すと、級を持つ人に 5 級の
 * 案内を一瞬見せてから替わる（中身の入れ替わり）。読み終えるまでは、どの級かを
 * 決めずに同じ高さの枠を出す。高さは本物の部品と同じ決め方で組む: 級の見出しは
 * 帯のバッジ（48pt）が行の高さを決め、段の行は `RankStageProgress` の余白と文字、
 * ボタンは `BeltButton` の余白と文字、その下は `TextLink` の余白と文字。帯色は
 * 級が決まっていないときの灰色（`beltCardFrame(undefined)`）。
 */
export function NextStepSkeleton() {
  const t = useTranslations("dashboard.nextStep");
  return (
    <View style={styles.section} testID="home-next-step-loading">
      <SectionTitle>{t("title")}</SectionTitle>
      <SkeletonGroup style={[styles.card, beltCardFrame(undefined)]}>
        <View style={styles.skeletonHeading}>
          <SkeletonBlock style={styles.skeletonBadge} />
          <View style={styles.skeletonHeadingLines}>
            <SkeletonText fontSize={16} fontWeight="700" width="80%" />
            <SkeletonText fontSize={16} fontWeight="700" width="45%" />
          </View>
        </View>
        <View style={styles.skeletonStages}>
          {Array.from({ length: STAGE_COUNT }, (_, index) => (
            <View
              key={index}
              style={[styles.skeletonStage, index > 0 && styles.divided]}
            >
              <SkeletonText fontSize={12} fontWeight="700" width="50%" />
              <SkeletonText fontSize={14} fontWeight="700" width="35%" />
            </View>
          ))}
        </View>
        <View style={styles.actions}>
          <SkeletonBlock style={styles.skeletonButton}>
            <SkeletonText fontSize={14} fontWeight="700" width={0} />
          </SkeletonBlock>
          <View style={styles.skeletonLink}>
            <SkeletonText fontSize={15} width={128} />
          </View>
        </View>
      </SkeletonGroup>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 16,
  },
  card: {
    gap: 16,
    padding: 16,
  },
  actions: {
    gap: 16,
    alignItems: "center",
  },
  skeletonHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  // BeltBadge の md と同じ直径
  skeletonBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  skeletonHeadingLines: {
    flex: 1,
    gap: 4,
  },
  // RankStageProgress の行と同じ枠と余白（段の名前 12pt + 値 14pt）
  skeletonStages: {
    flexDirection: "row",
    borderWidth: 1,
    borderColor: colors.panel,
    borderRadius: radius.lg,
    overflow: "hidden",
  },
  skeletonStage: {
    flex: 1,
    alignItems: "center",
    gap: 2,
    paddingHorizontal: 4,
    paddingVertical: 8,
  },
  divided: {
    borderLeftWidth: 1,
    borderLeftColor: colors.panel,
  },
  // BeltButton と同じ上下の余白 + 1px の枠
  skeletonButton: {
    alignSelf: "stretch",
    alignItems: "center",
    paddingVertical: 13 + 1,
  },
  // TextLink と同じ余白
  skeletonLink: {
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
});
