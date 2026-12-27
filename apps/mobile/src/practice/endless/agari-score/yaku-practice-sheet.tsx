import { recordYakuAnswer } from "../yaku-answer-record";
import { useContext, useEffect, useRef } from "react";
import { View, Text } from "react-native";
import { useRouter } from "expo-router";
import { useTranslations } from "use-intl";
import {
  useYakuPracticeEntry,
  practiceEntryContent,
  useYakuPractice,
  type PracticeSheetProps,
  type YakuPracticeBlocked,
  type YakuPracticeStart,
} from "@mahjong-scoring/features/practice/use-yaku-practice";
import {
  practiceContrastYaku,
  practiceTopicLabel,
} from "@mahjong-scoring/features/practice/yaku-practice";
import { MYPAGE_PLAN_PATH } from "@mahjong-scoring/features/routes";
import { Button } from "../../../components/button";
import { useRuleSettingsStore } from "../../../hooks/use-rule-settings-store";
import { SITE_URL } from "../../../lib/app-site-url";
import { useColors } from "../../../lib/use-theme";
import {
  practiceQuotaSource,
  refreshAgariQuota,
} from "../../quota/use-practice-quota";

import { PracticeQuotaPaywall } from "../../quota/practice-quota-paywall";
import { AgariQuestionPanel } from "./agari-question-panel";
import { YakuContrastNote } from "./yaku-contrast-note";

import { Screen, type ScreenHandle } from "../../../components/screen";
import { SessionColumn } from "../../../components/session-panes";
import { EndlessFooterActions } from "../endless-footer-actions";
import { EndlessNextButton } from "../endless-next-button";
import { JudgementMark } from "../../components/judgement-mark";
import { ScoreCounter } from "../../components/score-counter";
import { useJudgementHaptics } from "../../../hooks/use-judgement-haptics";

import { LaunchContext } from "./yaku-practice-host";

/**
 * 見出しとボタンの入口（web の `YakuPracticeSheet`）。練習を始めること自体が目的の
 * 場所（苦手な役のページ・レッスンの末尾）に置く。答え合わせの中では 1 行の入口
 * （`PracticeEntryRows`）を使う
 * 練習入口シート
 */
export function YakuPracticeSheet({
  topic,
  fallback,
  pending,
}: PracticeSheetProps) {
  const t = useTranslations("reference.yaku.practice");

  const colors = useColors();
  const name = practiceTopicLabel(topic, t, useTranslations("yakuNames"));
  const title = t("title", { name });
  const entry = useYakuPracticeEntry(
    topic,
    () => {},
    useContext(LaunchContext),
    SITE_URL,
    useRuleSettingsStore.getState,
    practiceQuotaSource,
    refreshAgariQuota,
    recordYakuAnswer,
  );
  return practiceEntryContent(
    entry,
    () => (
      <View style={{ marginTop: 12, gap: 12 }}>
        <Text style={{ fontWeight: "700", color: colors.foreground }}>
          {title}
        </Text>
        {/* 付く手だけが出ると思って解くと、付かない手を見落とす。始める前に断る */}
        {practiceContrastYaku(topic) && entry.session.count > 0 && (
          <Text style={{ fontSize: 13, color: colors.surface600 }}>
            {t("mixed", { name })}
          </Text>
        )}
        <Controls session={entry.session} close={() => {}} next={entry.begin} />
      </View>
    ),
    { fallback, pending },
  );
}

/**
 * 盤面の代わりに開く無料枠切れの案内（web の `YakuPracticePaywall`）。通常の練習の
 * ペイウォールと同じ画面で、閉じると元の画面へ戻る
 */
export function YakuPracticePaywall({
  blocked,
  close,
}: {
  readonly blocked: YakuPracticeBlocked;
  readonly close: () => void;
}) {
  const t = useTranslations("reference.yaku.practice");
  const name = practiceTopicLabel(
    blocked.topic,
    t,
    useTranslations("yakuNames"),
  );
  return (
    <PracticeQuotaPaywall
      menu="agari-score"
      title={t("title", { name })}
      limit={blocked.limit}
      signedIn={blocked.signedIn}
      backLabel={t(blocked.backKey ?? "back")}
      onBackToSetup={close}
    />
  );
}
function Controls({
  session,
  next,
  close,
}: {
  session: ReturnType<typeof useYakuPractice>;
  next: () => void;
  close: () => void;
}) {
  const colors = useColors();
  const t = useTranslations("reference.yaku.practice");
  const { index, complete, quota, busy, failed, count, retry } = session;
  const router = useRouter();
  return quota?.remaining === 0 ? (
    <View style={{ gap: 8 }}>
      <Text style={{ color: colors.foreground }}>{t("exhausted")}</Text>
      <Button
        onPress={() => {
          close();
          router.push(quota.signedIn ? MYPAGE_PLAN_PATH : "/sign-in");
        }}
      >
        {quota.signedIn ? t("plan") : t("login")}
      </Button>
    </View>
  ) : failed ? (
    <Button onPress={count ? next : retry}>{t("retry")}</Button>
  ) : count > 0 ? (
    <View style={{ gap: 8 }}>
      <Button
        variant={complete ? "secondary" : "primary"}
        loading={busy}
        disabled={busy}
        onPress={next}
      >
        {complete
          ? t("more", { count })
          : index
            ? t("next")
            : t("start", { count })}
      </Button>
      {typeof quota?.remaining === "number" && (
        <Text style={{ fontSize: 13, color: colors.surface500 }}>
          {t("remaining", { count: quota.remaining })}
        </Text>
      )}
    </View>
  ) : null;
}
export function YakuPracticeBoard({
  start,
  close,
}: {
  start: YakuPracticeStart;
  close: () => void;
}) {
  const colors = useColors();
  const t = useTranslations("reference.yaku.practice");
  const title = t("title", {
    name: practiceTopicLabel(start.topic, t, useTranslations("yakuNames")),
  });
  const session = useYakuPractice(
    start.topic,
    undefined,
    SITE_URL,
    useRuleSettingsStore.getState,
    practiceQuotaSource,
    refreshAgariQuota,
    start.mode,
    start,
  );
  const { board, index, size, mode, complete, busy, failed, count } = session;
  const {
    currentQuestion,
    isAnswered,
    questionSeq,
    stats,
    userAnswer,
    judgementResult,
  } = board;

  const score = useTranslations("agariScore");
  const ref = useRef<ScreenHandle>(null);
  useJudgementHaptics(stats.correct, stats.total - stats.correct);
  // 表示が切り替わったときだけ先頭へ戻し、開いた直後には送らない。iOS では開いた時点で
  // ヘッダーの高さが推定値のままで、`Screen` がそれで計算した先頭が実際の先頭とずれ、
  // 手牌の上に余白が残る
  const shown = useRef({ questionSeq, isAnswered });
  useEffect(() => {
    const previous = shown.current;
    if (
      previous.questionSeq === questionSeq &&
      previous.isAnswered === isAnswered
    )
      return;
    shown.current = { questionSeq, isAnswered };
    ref.current?.scrollToTop();
  }, [questionSeq, isAnswered]);
  if (!currentQuestion) return null;
  const showNext = isAnswered && !complete && !failed && count > 0;
  return (
    <Screen
      ref={ref}
      title={title + " · " + index + "/" + size}
      back
      backIcon="close"
      onBack={close}
      contentStyle={{ gap: 32 }}
      footer={
        showNext ? (
          <EndlessNextButton onPress={session.next} disabled={busy} />
        ) : complete ? (
          <Button fullWidth size="lg" onPress={close}>
            {t(start.backKey ?? "back")}
          </Button>
        ) : undefined
      }
    >
      <AgariQuestionPanel
        currentQuestion={currentQuestion}
        mode={mode}
        userAnswer={userAnswer}
        judgementResult={judgementResult}
        isAnswered={isAnswered}
        questionSeq={questionSeq}
        handleSubmit={session.submit}
      />
      <SessionColumn gap={24}>
        {isAnswered && (
          <YakuContrastNote topic={start.topic} question={currentQuestion} />
        )}
        {complete && (
          <View style={{ gap: 12 }}>
            <Text
              accessibilityRole="header"
              style={{
                fontWeight: "700",
                textAlign: "center",
                color: colors.surface900,
              }}
            >
              {t("result", { total: size, correct: stats.correct })}
            </Text>
            <View
              style={{
                flexDirection: "row",
                gap: 12,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {session.verdicts.map((correct, i) =>
                correct === undefined ? (
                  <Text
                    key={i}
                    accessibilityLabel={t("reveal")}
                    style={{
                      color: colors.surface500,
                      textAlign: "center",
                      width: 32,
                    }}
                  >
                    —
                  </Text>
                ) : (
                  <JudgementMark
                    key={i}
                    variant="badge"
                    verdict={correct ? "correct" : "incorrect"}
                    accessibilityLabel={score(
                      correct ? "board.correctLabel" : "board.incorrectLabel",
                    )}
                  />
                ),
              )}
            </View>
          </View>
        )}
        {isAnswered && !showNext && (
          <Controls session={session} next={session.next} close={close} />
        )}
        {!complete && (
          <>
            <ScoreCounter
              correct={stats.correct}
              incorrect={stats.total - stats.correct}
            />
            <EndlessFooterActions
              onExit={close}
              onReveal={board.revealAnswer}
              answered={isAnswered}
              revealDisabled={false}
            />
          </>
        )}
      </SessionColumn>
    </Screen>
  );
}
