import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslations } from "use-intl";
import {
  getChapterI18nPath,
  isColumnChapter,
  type CurriculumChapter,
  type CurriculumSection,
} from "@mahjong-scoring/features/curriculum/registry";
import { roundedPercent } from "@mahjong-scoring/features/percent";
import { chapterHref } from "@mahjong-scoring/features/routes";

import { Chip } from "../../components/chip";
import { LinkRow, LinkRowList } from "../../components/link-row";
import { radius, withAlpha } from "../../lib/theme";
import { themed, useColors } from "../../lib/use-theme";
import { isLessonPorted } from "../ported-lessons";
import { SECTION_COLORS } from "../lesson-colors";
import { DoneMark } from "../../dojo/done-mark";
import {
  SkeletonBlock,
  SkeletonGroup,
  SkeletonText,
} from "../../components/skeleton";

/** セクションの丸の大きさ */
const BULLET_SIZE = 12;

/**
 * 目次の見出し（色の丸 + 名前）
 * 目次見出し
 *
 * 直下の行の枠（`LinkRowList`）と左端をそろえて置く。章のセクションは
 * {@link TocSectionHeading} を使い、章を持たない一覧（手牌パターンの解説）は
 * 色と名前を渡してこれを直接使う。
 */
export function TocHeading({
  color,
  label,
}: {
  readonly color: string;
  readonly label: string;
}) {
  const styles = useStyles();
  return (
    <View style={styles.sectionHeader}>
      <View style={[styles.bullet, { backgroundColor: color }]} />
      <Text accessibilityRole="header" style={styles.sectionLabel}>
        {label}
      </Text>
    </View>
  );
}

/**
 * 章のセクションの見出し
 * 目次セクション見出し
 *
 * 丸の色はセクションの色（web の目次と同じ）で、どのセクションかを枠の外で示す。
 */
export function TocSectionHeading({
  section,
}: {
  readonly section: CurriculumSection;
}) {
  const t = useTranslations("learnCurriculum");
  return (
    <TocHeading
      color={SECTION_COLORS[section]}
      label={t(`sections.${section}`)}
    />
  );
}

/**
 * 目次のコラム 1 行
 *
 * 「コラム」の札と細い題名だけの 1 段。説明文・完了の印・「次はここから」を
 * 持たない — 順路のレッスンの間に差し込んだ寄り道だと、行の重さで分かるように
 */
function ColumnRow({ chapter }: { readonly chapter: CurriculumChapter }) {
  const t = useTranslations("learnCurriculum");
  const router = useRouter();
  return (
    <LinkRow
      onPress={() => router.push(chapterHref(chapter.slug))}
      title={t(`${getChapterI18nPath(chapter)}.title`)}
      plainTitle
      trailing={<Chip tone="neutral">{t("index.columnBadge")}</Chip>}
      disabled={!isLessonPorted(chapter.slug)}
      testID={`chapter-${chapter.slug}`}
    />
  );
}

/** 目次の章 1 行 */
function ChapterRow({
  chapter,
  isDone,
  isNext,
}: {
  readonly chapter: CurriculumChapter;
  readonly isDone: boolean;
  readonly isNext: boolean;
}) {
  const t = useTranslations("learnCurriculum");
  const router = useRouter();
  const path = getChapterI18nPath(chapter);
  const ported = isLessonPorted(chapter.slug);
  // 右端の印は 1 つだけ（開けない > 完了 > 次はここから）
  const trailing = !ported ? (
    <Chip tone="neutral">{t("index.unavailableBadge")}</Chip>
  ) : isDone ? (
    <DoneMark label={t("chapter.completedMark")} />
  ) : isNext ? (
    <Chip tone="amber">{t("index.nextChapterBadge")}</Chip>
  ) : undefined;

  return (
    <LinkRow
      onPress={() => router.push(chapterHref(chapter.slug))}
      title={t(`${path}.title`)}
      description={t(`${path}.description`)}
      trailing={trailing}
      highlighted={ported && isNext}
      disabled={!ported}
      testID={`chapter-${chapter.slug}`}
    />
  );
}

/**
 * レッスンの目次の 1 セクション
 * 目次
 *
 * セクションの見出し（色の丸 + 名前）の下に、章を枠付きの行の一覧
 * （`LinkRowList`。iOS の「グループ化された一覧」の形）で並べる。行は枠の
 * 幅いっぱいが押せ、題名・説明・右端の印（完了 / 「次はここから」）・矢印を持つ。
 * 「次はここから」の行は琥珀の地で示す。
 *
 * コラム（`ChapterKind`）は札と細い題名だけの 1 段で、レッスンより一段弱く描く。
 *
 * モバイルに本文を移植していない章は、目次の並びを崩さないよう行は残し、
 * 押せない形（淡い題名・矢印なし）に「アプリ版は準備中」を添える。
 *
 * 却下: web の目次の形（丸から最後の章までを縦の破線で束ね、章を字下げして
 * 枠なしで並べる）— 以前はこれを写していた。本の目次の飾りで、押せる範囲が
 * 行の形から読めず、文字も web の大きさ（14px / 12px）のままだった。枠の行に
 * すると区切り線が縦の線を横切るので、線は持たない。
 */
export function CurriculumToc({
  section,
  chapters,
  completedSlugs,
  nextSlug,
}: {
  readonly section: CurriculumSection;
  readonly chapters: readonly CurriculumChapter[];
  /** 完了したレッスン（章） */
  readonly completedSlugs: ReadonlySet<string>;
  readonly nextSlug: string | undefined;
}) {
  const styles = useStyles();
  if (chapters.length === 0) return undefined;

  return (
    <View style={styles.section}>
      <TocSectionHeading section={section} />
      <LinkRowList>
        {chapters.map((chapter) =>
          isColumnChapter(chapter) ? (
            <ColumnRow key={chapter.slug} chapter={chapter} />
          ) : (
            <ChapterRow
              key={chapter.slug}
              chapter={chapter}
              isDone={completedSlugs.has(chapter.slug)}
              isNext={nextSlug === chapter.slug}
            />
          ),
        )}
      </LinkRowList>
    </View>
  );
}

/**
 * カリキュラム全体の学習進捗を示すバー（web の `CurriculumProgressBar`）
 * 学習進捗バー
 *
 * @param completedCount 完了したレッスンの数
 * @param totalCount レッスンの総数
 * @param allCompleted すべて完了したか
 */
export function CurriculumProgressBar({
  completedCount,
  totalCount,
  allCompleted,
}: {
  readonly completedCount: number;
  readonly totalCount: number;
  readonly allCompleted: boolean;
}) {
  const styles = useStyles();
  const colors = useColors();
  const t = useTranslations("learnCurriculum.index");
  const percentage = roundedPercent(completedCount, totalCount);
  return (
    <View style={styles.progress}>
      <View style={styles.progressLabels}>
        <Text style={styles.progressLabel}>
          {t("progressLabel", { done: completedCount, total: totalCount })}
        </Text>
        <Text style={styles.progressPercent}>{`${percentage}%`}</Text>
      </View>
      <View
        style={styles.progressTrack}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: percentage }}
      >
        <View
          style={[
            styles.progressFill,
            {
              width: `${percentage}%`,
              // 全章を終えたら濃く、途中は薄い（web の bg-success / bg-success/70）
              backgroundColor: allCompleted
                ? colors.success
                : withAlpha(colors.success, 0.7),
            },
          ]}
        />
      </View>
    </View>
  );
}

/**
 * 進捗バーの読み込み中（レッスンの完了を読み終える前）
 * 進捗バースケルトン
 *
 * 空の記録で描くと、完了した章がある人にも「0 / n」と 0% を一瞬見せてから
 * 替わる。文字（12pt）と軌道（8pt）を本物と同じ寸法で出し、高さをそろえる。
 */
export function CurriculumProgressBarSkeleton() {
  const styles = useStyles();
  return (
    <SkeletonGroup style={styles.progress}>
      <View style={styles.progressLabels}>
        <SkeletonText fontSize={12} fontWeight="700" width="30%" />
        <SkeletonText fontSize={12} width={32} />
      </View>
      <SkeletonBlock style={styles.progressTrackSkeleton} />
    </SkeletonGroup>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    progressTrackSkeleton: {
      height: 8,
      borderRadius: radius.full,
    },
    section: {
      gap: 8,
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      minHeight: 28,
    },
    bullet: {
      width: BULLET_SIZE,
      height: BULLET_SIZE,
      borderRadius: BULLET_SIZE / 2,
    },
    sectionLabel: {
      flex: 1,
      fontSize: 15,
      fontWeight: "700",
      color: colors.foreground,
    },
    progress: {
      gap: 8,
    },
    progressLabels: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    progressLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.surface600,
    },
    progressPercent: {
      fontSize: 12,
      fontVariant: ["tabular-nums"],
      color: colors.surface600,
    },
    progressTrack: {
      height: 8,
      borderRadius: radius.full,
      backgroundColor: colors.surface100,
      overflow: "hidden",
    },
    progressFill: {
      height: "100%",
      borderRadius: radius.full,
    },
  }),
);
