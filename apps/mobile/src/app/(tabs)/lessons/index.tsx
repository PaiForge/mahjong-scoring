import { Fragment, useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useNavigation } from "expo-router";
import { useTranslations } from "use-intl";
import { MOBILE_AD_SLOTS } from "@mahjong-scoring/features/ads/native-ad";
import { adIndexAfterGroup } from "@mahjong-scoring/features/ads/spacing";
import {
  CURRICULUM_SECTIONS,
  chaptersBySection,
  isColumnChapter,
  pickNextChapter,
  type CurriculumChapterSlug,
} from "@mahjong-scoring/features/curriculum/registry";
import {
  rankForLessonFilter,
  type RankDefinition,
} from "@mahjong-scoring/features/ranks/registry";

import { NativeAdRow } from "../../../ads/native-ad-row";
import { useNativeAds } from "../../../ads/use-native-ads";
import { LinkRowList } from "../../../components/link-row";
import { Screen } from "../../../components/screen";
import { SectionTitle } from "../../../components/section-title";
import { TextLink } from "../../../components/text-link";
import {
  useAccountProgress,
  useCompletedLessons,
} from "../../../records/use-account-progress";
import { themed } from "../../../lib/use-theme";
import { TableModeBadge } from "../../../sanma/table-mode-badge";
import {
  CurriculumProgressBar,
  CurriculumProgressBarSkeleton,
  CurriculumToc,
} from "../../../lessons/components/curriculum-toc";
import { TehaiPatternGuideList } from "../../../lessons/patterns/tehai-pattern-guide-list";
import {
  countPortedCompleted,
  isLessonPorted,
  PORTED_LESSONS,
  UNPORTED_LESSON_SLUGS,
} from "../../../lessons/ported-lessons";

/** セクション別の章（並びは変わらないので 1 回だけ組む） */
const GROUPED = chaptersBySection();

/**
 * この画面の navigation のうち使う分（params の書き換えと、親のタブの
 * ボタンの押下）。画面はタブの中のスタックにいるので、タブの押下は親
 * （タブの navigator）から受ける。expo-router の `useNavigation` の既定の型は
 * タブのイベントを持たないので、ここで絞る
 */
interface LessonsTabNavigation {
  setParams(params: { readonly rank: undefined }): void;
  getParent():
    | { addListener(type: "tabPress", callback: () => void): () => void }
    | undefined;
}

/**
 * レッスン（目次）
 *
 * @description
 * 進捗バーから始め、セクション（はじめに / 満貫 / 役 / 符 / 点数計算 / 記憶術）ごとに
 * レッスン（章）を並べ、完了の印・「次はここから」を出す（web の `/lessons`）。
 * 完了は端末に記録したもの。モバイルに本文を移植していないレッスンも並びに残すが
 * 開けず、進捗の分母と「次はここから」の候補から外す。セクションの切れ目に
 * 広告の行を間隔を広げながら置く（web と同じ）。末尾には、順路とは別枠の
 * 手牌パターンの解説の一覧（`TehaiPatternGuideList`。級で絞った目次には出さない）。
 *
 * `?rank=<級>` で開くと、その級の前提レッスンだけに絞った目次になる（web と同じ。
 * ホーム・道場の級の進み具合の「学ぶ」の行き先）。進捗バーと「次はここから」も
 * その級の中で数え、下に全レッスンへ戻る操作を置く。タブは開いたまま残るので、
 * 絞り込みは params に持ったまま、戻る操作とタブのボタンの押下で params から消す
 * （タブバーの「レッスン」はいつでも全体の目次の入口）。
 *
 * @flow
 * レッスンの行を押すと `/lessons/<slug>`、手牌パターンの解説の行を押すと
 * `/lessons/patterns/<key>` を開く。
 */
export default function LessonsTab() {
  const { rank: rankParam } = useLocalSearchParams<{ rank?: string }>();
  const navigation = useNavigation<LessonsTabNavigation>();
  const rank = rankForLessonFilter(rankParam);

  useEffect(
    () =>
      navigation
        .getParent()
        ?.addListener("tabPress", () =>
          navigation.setParams({ rank: undefined }),
        ),
    [navigation],
  );

  if (rank !== undefined) {
    return (
      <RankLessonsIndex
        rank={rank}
        onShowAll={() => navigation.setParams({ rank: undefined })}
      />
    );
  }
  return <AllLessonsIndex />;
}

/** 全レッスンの目次 */
function AllLessonsIndex() {
  const styles = useStyles();
  const t = useTranslations("learnCurriculum.index");
  const { pending } = useAccountProgress();
  // 読み終えるまでは完了の印も「次はここから」も出さない（空の記録で描くと、
  // 完了した章がある人にも 1 章目を「次」と一瞬見せてから替わる）
  const completedSlugs = useCompletedLessonsOrNone(pending);
  const next = pickNextChapter(
    new Set([...completedSlugs, ...UNPORTED_LESSON_SLUGS]),
  );
  const completedCount = countPortedCompleted(completedSlugs);
  const allCompleted = next === undefined;
  const ads = useNativeAds(MOBILE_AD_SLOTS.learnIndex);

  return (
    <Screen title={t("pageTitle")} titleAction={<TableModeBadge />}>
      <View style={styles.page}>
        {pending ? (
          <CurriculumProgressBarSkeleton />
        ) : (
          <CurriculumProgressBar
            completedCount={completedCount}
            totalCount={PORTED_LESSONS.length}
            allCompleted={allCompleted}
          />
        )}

        {CURRICULUM_SECTIONS.map((section, index) => {
          const adIndex = adIndexAfterGroup(index);
          const ad = adIndex === undefined ? undefined : ads[adIndex];
          return (
            <Fragment key={section}>
              <CurriculumToc
                section={section}
                chapters={GROUPED.get(section) ?? []}
                completedSlugs={completedSlugs}
                nextSlug={pending ? undefined : next?.slug}
              />
              {/* 広告はセクションの切れ目に 1 行ずつ。セクションの中（章の並び）には
                  入れない — レッスンの順序は学習の順序で、間に挟まると順路が途切れる。
                  目次のセクションと同じ枠の 1 行にする（枠なしだと枠の並びの間で浮く） */}
              {ad !== undefined && (
                <LinkRowList>
                  <NativeAdRow creative={ad} />
                </LinkRowList>
              )}
            </Fragment>
          );
        })}

        {!pending && allCompleted && (
          <Text style={styles.allCompleted}>{t("allCompletedMessage")}</Text>
        )}

        {/* 順路の外の読み物。進捗の分母にも「次はここから」にも数えない */}
        <TehaiPatternGuideList />
      </View>
    </Screen>
  );
}

/**
 * 1 つの級の前提レッスンだけに絞った目次（web の `RankLessonsIndex`）
 *
 * 進捗バーと「次はここから」はその級のモバイルで開けるレッスンの中で数える。
 * 広告は置かない（セクションが 1〜2 個の短い一覧で、切れ目に挟むと広告が主役になる）。
 */
function RankLessonsIndex({
  rank,
  onShowAll,
}: {
  readonly rank: RankDefinition;
  readonly onShowAll: () => void;
}) {
  const styles = useStyles();
  const t = useTranslations("learnCurriculum.index");
  const tRanks = useTranslations("ranks");
  const { pending } = useAccountProgress();
  const completedSlugs = useCompletedLessonsOrNone(pending);
  const rankSlugs: ReadonlySet<CurriculumChapterSlug> = new Set(
    rank.learnChapterSlugs,
  );
  const chapters = CURRICULUM_SECTIONS.flatMap(
    (section) => GROUPED.get(section) ?? [],
  ).filter((chapter) => rankSlugs.has(chapter.slug));
  const lessons = chapters.filter(
    (chapter) => !isColumnChapter(chapter) && isLessonPorted(chapter.slug),
  );
  const completedCount = lessons.filter((chapter) =>
    completedSlugs.has(chapter.slug),
  ).length;
  const next = lessons.find((chapter) => !completedSlugs.has(chapter.slug));

  return (
    <Screen title={t("pageTitle")} titleAction={<TableModeBadge />}>
      <View style={styles.rankPage}>
        <SectionTitle>
          {t("rankFilterTitle", { rank: tRanks(`names.${rank.slug}`) })}
        </SectionTitle>
        {pending ? (
          <CurriculumProgressBarSkeleton />
        ) : (
          <CurriculumProgressBar
            completedCount={completedCount}
            totalCount={lessons.length}
            allCompleted={next === undefined}
          />
        )}
        {CURRICULUM_SECTIONS.map((section) => (
          <CurriculumToc
            key={section}
            section={section}
            chapters={chapters.filter((chapter) => chapter.section === section)}
            completedSlugs={completedSlugs}
            nextSlug={pending ? undefined : next?.slug}
          />
        ))}
        <View style={styles.showAll}>
          <TextLink onPress={onShowAll} testID="lessons-show-all">
            {t("allLessonsLink")}
          </TextLink>
        </View>
      </View>
    </Screen>
  );
}

const NO_COMPLETED_LESSONS: ReadonlySet<CurriculumChapterSlug> = new Set();

/** 完了したレッスン。読み終えるまで（`pending`）は空 */
function useCompletedLessonsOrNone(
  pending: boolean,
): ReadonlySet<CurriculumChapterSlug> {
  const completed = useCompletedLessons();
  return pending ? NO_COMPLETED_LESSONS : completed;
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    page: {
      gap: 32,
    },
    rankPage: {
      gap: 24,
    },
    showAll: {
      alignItems: "center",
    },
    allCompleted: {
      fontSize: 14,
      textAlign: "center",
      color: colors.surface600,
    },
  }),
);
