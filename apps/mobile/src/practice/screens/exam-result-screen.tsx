import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslations } from "use-intl";
import { MOBILE_AD_SLOTS } from "@mahjong-scoring/features/ads/native-ad";
import { isExamPassed } from "@mahjong-scoring/features/exam/exam-outcome";
import {
  practiceMenuBySlug,
  type PracticeMenuSlug,
} from "@mahjong-scoring/features/practice-menu-types";
import { challengeViewSettings } from "@mahjong-scoring/features/practice/challenge-view-settings";
import {
  DOJO_PATH,
  practiceHref,
  practicePlayHref,
} from "@mahjong-scoring/features/routes";

import { NativeAdCard } from "../../ads/native-ad-card";
import { useNativeAds } from "../../ads/use-native-ads";
import { buttonForeground } from "../../components/button";
import { FooterButtonPair } from "../../components/footer-button-pair";
import { RotateCcwIcon } from "../../components/icons/icons";
import { Screen } from "../../components/screen";
import { useHardwareBack } from "../../hooks/use-hardware-back";
import { SectionTitle } from "../../components/section-title";
import { themed, useColors } from "../../lib/use-theme";
import {
  useFinishGrantedRanks,
  useFinishStatus,
} from "../../records/account-sync";
import { useChallengeResultStore } from "../challenge-result-store";
import { MistakeRevealProvider } from "../components/mistake-reveal";
import { PracticeRelatedChapters } from "../components/practice-chapter-section";
import { ExamResultSummary } from "../exam/exam-result-summary";
import { RankUpSheet } from "../exam/rank-up-sheet";
import type { PracticeScreens } from "../practice-screens";
import { useCloseSession } from "../../hooks/use-close-session";
import { useGoToTab } from "../../hooks/use-go-to-tab";

/**
 * 昇級試験の結果画面
 *
 * @description
 * 本文は web の試験の結果ページ（`ResultView` の試験の分岐）と同じ並びから
 * ボタン群を抜いたもの: 結果（合否・合格ラインまでの棒・ペース）→ 広告のカード →
 * 問題別の結果 → 前提となるレッスン。web が結果と補助の操作の間に置く昇級のバナーは並びに
 * 入れず、結果の上のシートで知らせる（`RankUpSheet`）。試験は成績を記録しないので、
 * 練習の結果画面にある記録の節（経験値・過去の記録との比較・マイレコードへの
 * 導線）は持たない。
 *
 * 前提となるレッスンは web と同じく最下部に置く（落ちた人が復習しに行く先で、
 * 次の行動より前に出さない）。見出しと章は試験の説明画面・道場と同じ
 * （`PracticeRelatedChapters`。その級の前提章をすべて並べる）。
 *
 * 合否の帯は手元の正解数で出し、段級位はサーバーの判定（確定の応答）で
 * 出す。判定を受け取れていない間は、合否の下にその旨を 1 行添える。
 *
 * 「もう一度」と「道場に戻る」は本文に置かず、下端の帯に 1 行で並べる
 * （`Screen` の `footer` に `FooterButtonPair`。練習の結果画面と同じ形）。合格したら
 * 主（右）は道場へ、「もう一度」は従（左）に下がる（web の `primaryAction: "parent"`）。
 * 不合格なら逆。問題別の結果を読み終えた位置からもどちらも押せる。web はボタン群を
 * 本文に置き、主ボタンを問題別の結果の末尾にもう 1 つ置いている。
 *
 * 却下: 主ボタンだけを帯に置き、もう片方を本文の途中の文字の操作にする形（以前は
 * これ）。二択の片方がスクロールで画面の外へ流れた。
 *
 * @flow
 * 1. 試験の画面が終了時に結果をメモリのストアへ置いてここへ置き換える
 * 2. 合格なら「道場に戻る」、不合格なら「もう一度」
 * 3. ヘッダーの × と Android の戻るは結果のモーダルを閉じて下の画面へ戻る
 *    （下に何も無ければ試験の説明画面へ置き換える。`useCloseSession`）
 */
export function ExamResultScreen({
  slug,
  screens,
}: {
  readonly slug: PracticeMenuSlug;
  readonly screens: PracticeScreens;
}) {
  const styles = useStyles();
  const colors = useColors();
  const { namespace, timeLimit } = practiceMenuBySlug(slug);
  const { goalCount } = challengeViewSettings(slug);
  const t = useTranslations(namespace);
  const tc = useTranslations("challenge");
  const router = useRouter();
  const goToTab = useGoToTab();
  const attempt = useChallengeResultStore((s) => s.attempt);
  const current = attempt?.slug === slug ? attempt : undefined;
  const { ProblemList } = screens;
  const [ad] = useNativeAds(MOBILE_AD_SLOTS.examResult);
  const close = useCloseSession(practiceHref(slug));

  useHardwareBack(close);

  // 試験で使った合格ライン（記録付きの回はサーバーの値）。結果が無い
  // ときだけ手元のレジストリに戻る
  const minScore = current?.goalCount ?? goalCount ?? 0;
  const passed =
    current !== undefined &&
    isExamPassed(current.finalResult.correctCount, minScore);
  const retry = () => router.replace(practicePlayHref(slug));
  const toDojo = () => goToTab(DOJO_PATH);
  // 合格なら主（右）が道場へ、不合格なら主が「もう一度」。もう片方は左の従に
  // 並べる（`FooterButtonPair`）
  const retryButton = (variant: "primary" | "secondary") => ({
    label: tc("retryButton"),
    icon: (
      <RotateCcwIcon
        size={16}
        color={buttonForeground(variant, false, colors)}
      />
    ),
    onPress: retry,
    testID: "exam-retry",
  });
  const dojoButton = {
    label: tc("backToDojo"),
    onPress: toDojo,
    testID: "exam-to-dojo",
  };
  const footer = passed ? (
    <FooterButtonPair
      secondary={retryButton("secondary")}
      primary={dojoButton}
    />
  ) : (
    <FooterButtonPair secondary={dojoButton} primary={retryButton("primary")} />
  );

  return (
    <Screen
      title={t("title")}
      back
      backIcon="close"
      onBack={close}
      contentStyle={styles.content}
      footer={footer}
    >
      <MistakeRevealProvider>
        <View style={styles.section}>
          <SectionTitle>{tc("resultSectionTitle")}</SectionTitle>
          {current !== undefined ? (
            <ExamResultSummary
              correct={current.finalResult.correctCount}
              total={current.finalResult.totalCount}
              elapsedMs={current.elapsedMs}
              minScore={minScore}
              timeLimitSec={timeLimit}
            />
          ) : (
            <Text style={styles.unavailable} testID="result-unavailable">
              {tc("resultUnavailable")}
            </Text>
          )}
          <GradingStatus attemptId={current?.recordedAttemptId} />
        </View>

        <Promotion attemptId={current?.recordedAttemptId} />

        {ad !== undefined && <NativeAdCard creative={ad} />}

        {current !== undefined &&
          ProblemList !== undefined &&
          current.results.length > 0 && (
            <View style={styles.problemList}>
              <ProblemList results={current.results} />
            </View>
          )}

        <PracticeRelatedChapters slug={slug} />
      </MistakeRevealProvider>
    </Screen>
  );
}

/** 合否の判定を受け取れたか。受け取れたら何も出さない（帯とバナーが語る） */
function GradingStatus({
  attemptId,
}: {
  readonly attemptId: string | undefined;
}) {
  const styles = useStyles();
  const t = useTranslations("examResult.status");
  const status = useFinishStatus(attemptId);
  if (status === undefined || status === "recorded") return undefined;
  return (
    <Text style={styles.status} testID="grading-status">
      {t(status)}
    </Text>
  );
}

/** 今回の試験で付与された段級位（サーバーの判定）を結果の上のシートで知らせる */
function Promotion({ attemptId }: { readonly attemptId: string | undefined }) {
  const granted = useFinishGrantedRanks(attemptId);
  if (granted === undefined || granted.length === 0) return undefined;
  return <RankUpSheet slugs={granted} />;
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    content: {
      gap: 32,
    },
    section: {
      gap: 16,
    },
    unavailable: {
      fontSize: 15,
      lineHeight: 24,
      color: colors.surface600,
    },
    status: {
      fontSize: 15,
      lineHeight: 24,
      color: colors.surface600,
    },
    problemList: {
      gap: 16,
    },
  }),
);
