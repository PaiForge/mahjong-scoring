import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslations } from "use-intl";
import { formatPublishedDate } from "@mahjong-scoring/features/curriculum/published-date";
import {
  getChapterBySlug,
  type CurriculumChapter,
} from "@mahjong-scoring/features/curriculum/registry";
import { chapterHref } from "@mahjong-scoring/features/routes";
import {
  tehaiPatternGuideOf,
  type TehaiPatternGuideKey,
} from "@mahjong-scoring/features/tehai-patterns/guides";

import { MembersOnlyGate } from "../../auth/members-only-gate";
import { LinkRow, LinkRowList } from "../../components/link-row";
import { Screen } from "../../components/screen";
import { SectionTitle } from "../../components/section-title";
import { useAppLocale } from "../../lib/use-app-locale";
import { themed } from "../../lib/use-theme";
import { LessonNotFound } from "../lesson-screen";
import { isLessonPorted } from "../ported-lessons";
import { tehaiPatternGuideContent } from "./pattern-guide-registry";

/**
 * 手牌パターンの解説の画面（web の `TehaiPatternGuideLayout`）
 * 手牌パターン解説画面
 *
 * 「見出し → 本文（前半 → 会員だけの後半）→ あわせて読む → 公開日」を 1 画面で通す。レッスンの画面
 * （`LessonScreen`）を使わないのは、解説が順路に属さず、確認問題・完了・
 * 前後のレッスンへのリンクを持たないため。広告も置かない（調べに来て読んで戻る
 * 短い画面で、web の同じページにも広告の置き場所が無い）。
 *
 * - 見出しは答え合わせの注意書きと同じ名前（`tehaiPatterns.patterns.<key>.name`）。
 *   目次の行・注意書きのリンクと同じ名前の画面に着いたと分かるようにする
 * - 本文の用語はルートの用語リンク（用語の画面のシート）で開く
 * - あわせて読むのは行リンク（読みに行くだけの導線。ボタンにしない）。レッスンは
 *   この画面の上に積み、戻るで解説へ帰る
 * - 解説を持たないキー・辞書の無い言語（英語の端末）では、レッスンと同じ
 *   「見つかりません」を出す
 *
 * @design 後半の文言はアプリに同梱したまま、画面で出し分ける
 * web はサーバーで会員を確かめてから後半を送るが、アプリの辞書は全文を同梱する。
 * バンドルを解析すれば読めるのは承知のうえで、通信なしで読めることを取る。
 *
 * @param patternKey ルートの値（未検証）
 */
export function TehaiPatternGuideScreen({
  patternKey,
}: {
  readonly patternKey: string | undefined;
}) {
  const locale = useAppLocale();
  const guide = tehaiPatternGuideContent(patternKey, locale);
  if (guide === undefined) return <LessonNotFound />;
  return (
    <TehaiPatternGuideScreenContent
      patternKey={guide.key}
      lessons={guide.relatedLessons.flatMap((slug) => {
        const chapter = getChapterBySlug(slug);
        // アプリで開けないレッスンは並べない（押しても「見つかりません」になる）
        return chapter === undefined || !isLessonPorted(slug) ? [] : [chapter];
      })}
      membersPart={guide.renderMembersPart()}
      membersPreview={guide.renderMembersPreview()}
    >
      {guide.render()}
    </TehaiPatternGuideScreenContent>
  );
}

function TehaiPatternGuideScreenContent({
  patternKey,
  lessons,
  membersPart,
  membersPreview,
  children,
}: {
  readonly patternKey: TehaiPatternGuideKey;
  readonly lessons: readonly CurriculumChapter[];
  /** 本文のうち会員だけが読める後半 */
  readonly membersPart: ReactNode;
  /** 後半の、本文を埋め草にした姿 */
  readonly membersPreview: ReactNode;
  readonly children: ReactNode;
}) {
  const styles = useStyles();
  const router = useRouter();
  const locale = useAppLocale();
  const tAll = useTranslations();
  const tPatterns = useTranslations("tehaiPatterns");
  const tGuides = useTranslations("tehaiPatternGuides");
  const { publishedAt } = tehaiPatternGuideOf(patternKey);

  return (
    <Screen
      // 例: tehaiPatterns.patterns.pinfu-kuzure.name
      title={tPatterns(`patterns.${patternKey}.name`, { yaku: "both" })}
      back
    >
      <View style={styles.body} testID="tehai-pattern-guide">
        {children}

        <MembersOnlyGate
          testID="tehai-pattern-guide-members-gate"
          preview={membersPreview}
          labels={{
            title: tGuides("common.membersOnly.title"),
            // 例: tehaiPatternGuides.pages.pinfu-kuzure.membersOnlyDescription
            description: tGuides(`pages.${patternKey}.membersOnlyDescription`),
            cta: tGuides("common.membersOnly.cta"),
            signIn: tGuides("common.membersOnly.signIn"),
          }}
        >
          {membersPart}
        </MembersOnlyGate>

        {lessons.length > 0 && (
          <View style={styles.related}>
            <SectionTitle>{tGuides("common.relatedTitle")}</SectionTitle>
            <LinkRowList>
              {lessons.map((chapter) => (
                <LinkRow
                  key={chapter.slug}
                  onPress={() => router.push(chapterHref(chapter.slug))}
                  // 例: learnCurriculum.chapters.pinfuScore.title
                  title={tAll(`${chapter.i18nKey}.title`)}
                  description={tAll(`${chapter.i18nKey}.description`)}
                  testID={`pattern-guide-lesson-${chapter.slug}`}
                />
              ))}
            </LinkRowList>
          </View>
        )}

        <Text style={styles.published}>
          {tGuides("common.publishedOn", {
            date: formatPublishedDate(publishedAt, locale),
          })}
        </Text>
      </View>
    </Screen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    body: {
      gap: 40,
    },
    related: {
      gap: 16,
    },
    published: {
      fontSize: 12,
      color: colors.surface500,
    },
  }),
);
