import { StyleSheet, View } from "react-native";
import { useTranslations } from "use-intl";
import {
  CURRICULUM_SECTIONS,
  getChapterBySlug,
  getChapterI18nPath,
  type CurriculumChapterSlug,
} from "@mahjong-scoring/features/curriculum/registry";
import { chapterHref, LESSONS_PATH } from "@mahjong-scoring/features/routes";

import { LinkRow, LinkRowList } from "../components/link-row";
import { TextLink } from "../components/text-link";
import { TocSectionHeading } from "../lessons/components/curriculum-toc";
import { DoneMark } from "./done-mark";
import { useGoToTab } from "../hooks/use-go-to-tab";
import { useOpenFromModal } from "../hooks/use-open-from-modal";

/**
 * 章スラッグの並びをセクションごとの目次として描く（web の `ChapterTocList`）
 * 章目次リスト
 *
 * カリキュラム全体ではなく「選んだ章だけ」を目次の書式で見せる（練習・昇級試験の
 * 説明と結果・練習一覧・級の詳細の前提のレッスン）。レッスンの目次（`CurriculumToc`）と
 * 同じ形で、セクション見出し（色の丸 + 名前）の下に枠付きの行（題名・説明・矢印）を
 * 並べ、完了したレッスンには済みの印を添える。
 * 「次はここから」の印は出さない（進む順の案内はレッスンの目次の役割）。
 *
 * 章は `useOpenFromModal` で開く。級の詳細のシートの中から開くと、シートを
 * 閉じてからレッスンを積む（iOS ではシートの後に積んだ通常の画面はシートの
 * 下に入って見えない）。モーダルの外（練習一覧・試験の説明）ではただの `push`。
 */
export function ChapterTocList({
  slugs,
  completedSlugs,
}: {
  /** 表示する章（カリキュラムの表示順で渡す） */
  readonly slugs: readonly CurriculumChapterSlug[];
  /** 完了したレッスン（章）。完了の印を出さない場面では空集合を渡す */
  readonly completedSlugs: ReadonlySet<string>;
}) {
  const t = useTranslations("learnCurriculum");
  const openFromModal = useOpenFromModal();
  const chapters = slugs
    .map(getChapterBySlug)
    .filter((chapter) => chapter !== undefined);

  return (
    <View style={styles.root}>
      {CURRICULUM_SECTIONS.map((section) => {
        const sectionChapters = chapters.filter(
          (chapter) => chapter.section === section,
        );
        if (sectionChapters.length === 0) return undefined;
        return (
          <View key={section} style={styles.section}>
            <TocSectionHeading section={section} />
            <LinkRowList>
              {sectionChapters.map((chapter) => {
                const path = getChapterI18nPath(chapter);
                return (
                  <LinkRow
                    key={chapter.slug}
                    onPress={() => openFromModal(chapterHref(chapter.slug))}
                    title={t(`${path}.title`)}
                    description={t(`${path}.description`)}
                    trailing={
                      completedSlugs.has(chapter.slug) ? (
                        <DoneMark label={t("chapter.completedMark")} />
                      ) : undefined
                    }
                    testID={`chapter-${chapter.slug}`}
                  />
                );
              })}
            </LinkRowList>
          </View>
        );
      })}
    </View>
  );
}

/**
 * レッスンの目次への導線（web の `CurriculumTocLink`）
 * 目次リンク
 *
 * 章を抜粋して見せたセクションの末尾に、右端揃えのテキストリンクで置く。
 * 練習一覧のように、後ろへ別の節が続く場所では中央に置く（web と同じ）。
 */
export function CurriculumTocLink({
  align = "end",
}: {
  /** 寄せる側。既定は右端 */
  readonly align?: "end" | "center";
} = {}) {
  const t = useTranslations("learnCurriculum");
  const goToTab = useGoToTab();
  return (
    <View style={align === "center" ? styles.tocLinkCenter : styles.tocLink}>
      <TextLink
        onPress={() => goToTab(LESSONS_PATH)}
        testID="curriculum-toc-link"
      >
        {t("tocLink")}
      </TextLink>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 24,
  },
  section: {
    gap: 8,
  },
  tocLink: {
    alignItems: "flex-end",
  },
  tocLinkCenter: {
    alignItems: "center",
  },
});
