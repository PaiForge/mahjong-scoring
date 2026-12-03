import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useTranslations } from "use-intl";
import {
  CURRICULUM_SECTIONS,
  chaptersBySection,
  pickNextChapter,
} from "@mahjong-scoring/features/curriculum/registry";
import { buildJourney } from "@mahjong-scoring/features/journey/journey";
import {
  generateAgariHelpSample,
  HELP_TOUR_ALL_CORRECT,
} from "@mahjong-scoring/features/practice/help-tour-sample";
import { scoreAnswerToUserAnswer } from "@mahjong-scoring/features/results/payment-adapter";

import { SectionTitle } from "../components/section-title";
import { RankJourneyCard } from "../dojo/rank-journey-card";
import {
  CurriculumProgressBar,
  CurriculumToc,
} from "../lessons/components/curriculum-toc";
import {
  PORTED_LESSONS,
  UNPORTED_LESSON_SLUGS,
} from "../lessons/ported-lessons";
import { ActivityChart } from "../mypage/activity-chart";
import { ProfileHeading } from "../mypage/profile-heading";
import { useMypagePreviewSample } from "../mypage/use-mypage-preview-sample";
import { QuestionDisplay } from "../practice/components/question-display";
import { ResultDisplay } from "../practice/endless/agari-score/result-display";
import type { OnboardingSlide } from "./onboarding-gate";

/** セクション別の章（並びは変わらないので 1 回だけ組む） */
const GROUPED = chaptersBySection();

/** 見本で「完了」にするレッスン（先頭の 2 つ） */
const SAMPLE_COMPLETED: ReadonlySet<string> = new Set(
  PORTED_LESSONS.slice(0, 2).map((chapter) => chapter.slug),
);

/** 見本の「次はここから」。アプリで開けるレッスンの中から選ぶ（目次と同じ） */
const SAMPLE_NEXT = pickNextChapter(
  new Set([...SAMPLE_COMPLETED, ...UNPORTED_LESSON_SLUGS]),
);

/**
 * 見本の行程: まだ何も始めていない人のもの（5級が「次の目標」）
 *
 * 紹介を見た人が道場を開いたときに並ぶものと同じにする。取得済みの級を混ぜた
 * 見本は彩りが出るが、段の進み具合（学ぶ 0 / n）と食い違って見える
 */
const SAMPLE_JOURNEY = buildJourney({
  completedLessonSlugs: new Set(),
  attemptedPractices: [],
  achievedRankSlugs: [],
});

/** レッスンの目次の見本（進捗バーと目次。本物は `app/(tabs)/lessons/index.tsx`） */
function LessonsPreview() {
  return (
    <View style={styles.lessons}>
      <CurriculumProgressBar
        completedCount={SAMPLE_COMPLETED.size}
        totalCount={PORTED_LESSONS.length}
        allCompleted={false}
      />
      {CURRICULUM_SECTIONS.map((section) => (
        <CurriculumToc
          key={section}
          section={section}
          chapters={GROUPED.get(section) ?? []}
          completedSlugs={SAMPLE_COMPLETED}
          nextSlug={SAMPLE_NEXT?.slug}
        />
      ))}
    </View>
  );
}

/**
 * 和了形の点数計算の答え合わせの見本（盤面と正解の表）
 *
 * 設定画面の「?」（`AgariScoreHelpTour`）の「結果」の枚と同じ組み方。出題は
 * 開いたときに 1 度だけ作って固定する（描き直すたびに手牌が替わらないように）。
 */
function PracticePreview() {
  const [sample] = useState(generateAgariHelpSample);
  if (sample === undefined) return undefined;
  return (
    <View style={styles.practice}>
      <QuestionDisplay question={sample} />
      <ResultDisplay
        question={sample}
        userAnswer={scoreAnswerToUserAnswer(sample.answer)}
        result={HELP_TOUR_ALL_CORRECT}
        requireHanFu
      />
    </View>
  );
}

/** 道場の「点数計算・黒帯への道」の見本（全段級位の閉じたカード） */
function DojoPreview() {
  const t = useTranslations("dojo");
  return (
    <View style={styles.dojo}>
      <SectionTitle>{t("journeyTitle")}</SectionTitle>
      {SAMPLE_JOURNEY.ranks.map((journey) => (
        <RankJourneyCard
          key={journey.rank.slug}
          journey={journey}
          expanded={false}
        />
      ))}
    </View>
  );
}

/** マイページの見本（見出しとアクティビティ。値は `useMypagePreviewSample`） */
function AccountPreview() {
  const t = useTranslations("mypage");
  const mypage = useMypagePreviewSample();
  return (
    <View style={styles.account}>
      <ProfileHeading mypage={mypage} />
      <View style={styles.accountSection}>
        <SectionTitle>{t("activityTitle")}</SectionTitle>
        <ActivityChart days={mypage.recentActivity} />
      </View>
    </View>
  );
}

/**
 * 紹介のスライドが端末の枠に入れて見せる画面の見本
 * スライドの見本
 *
 * 画面を撮った画像ではなく、その画面の本物の部品を架空の値で描く。画像は
 * 言語ごと・画面を直すたびに撮り直しが要り、アプリの大きさも増える。部品なら
 * 辞書の言語で出て、画面を直せば見本も一緒に変わる。押せなくするのと読み上げから
 * 外すのは枠（`DeviceFrame`）が行う。
 */
export function SlidePreview({ slide }: { readonly slide: OnboardingSlide }) {
  switch (slide) {
    case "lessons":
      return <LessonsPreview />;
    case "practice":
      return <PracticePreview />;
    case "dojo":
      return <DojoPreview />;
    case "account":
      return <AccountPreview />;
  }
}

const styles = StyleSheet.create({
  lessons: {
    gap: 32,
  },
  practice: {
    gap: 16,
  },
  dojo: {
    gap: 16,
  },
  account: {
    gap: 32,
  },
  accountSection: {
    gap: 16,
  },
});
