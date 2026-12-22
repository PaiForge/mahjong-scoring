import {
  practiceHref,
  REFERENCE_YAKU_PATH,
} from "@mahjong-scoring/features/routes";
import { yakuLabel } from "@mahjong-scoring/features/yaku/yaku-labels";
import {
  analyzeYakuWeakness,
  MIN_ANSWERS_FOR_ANALYSIS,
  MIN_EXPECTED_FOR_MISSED,
  MIN_WRONG,
  MISSED_RATE_THRESHOLD,
  type YakuAnswerSummary,
} from "@mahjong-scoring/features/yaku-weakness/analysis";
import { YAKU_ANSWER_RECORD_LIMIT } from "@mahjong-scoring/features/yaku-weakness/record";
import { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslations } from "use-intl";

import { FormMessage } from "../../auth/form-message";
import { Button } from "../../components/button";
import { ConfirmationModal } from "../../components/confirmation-modal";
import { LoadingIndicator } from "../../components/load-state";
import { Screen } from "../../components/screen";
import { usePullToRefresh } from "../../components/screen-refresh";
import { SectionTitle } from "../../components/section-title";
import { TextLink } from "../../components/text-link";
import { radius } from "../../lib/theme";
import { themed } from "../../lib/use-theme";
import { MypageGate, MypageLoadFailed } from "../../mypage/mypage-gate";
import { useMypageRead } from "../../mypage/use-mypage-read";
import {
  clearYakuAnswers,
  fetchYakuAnswerSummary,
} from "../../mypage/yaku-answers-api";
import { PracticeTopicEntry } from "../../practice/endless/agari-score/practice-topic-entry";

/**
 * 苦手な役
 *
 * web の `/mypage/weak-yaku` と同じ内容。役を選んで答えた解答の記録（直近 200 回分）から、
 * 見落としの多い役と誤って選ぶことの多い役を、根拠の回数と対象の解答数つきで挙げる。
 * 判定は web と同じ関数（features の `analyzeYakuWeakness`）で、材料はアプリ向け API が
 * 返す本人の集計。役ごとの「練習する」で役別の練習を開く（無料枠は和了形の点数計算と
 * 共有。復習なので役を必ず答えさせる）。本人が記録を消せる。
 */
export default function WeakYakuScreen() {
  const styles = useStyles();
  const t = useTranslations("mypage.weakYaku");
  return (
    <Screen title={t("pageTitle")} back contentStyle={styles.content}>
      <MypageGate>{(userId) => <WeakYaku userId={userId} />}</MypageGate>
    </Screen>
  );
}

function WeakYaku({ userId }: { readonly userId: string }) {
  const t = useTranslations("mypage.weakYaku");
  const { state, reload } = useMypageRead(
    useCallback(() => fetchYakuAnswerSummary(userId), [userId]),
  );
  usePullToRefresh(reload);
  if (state.kind === "loading") return <LoadingIndicator />;
  if (state.kind === "failed")
    return <MypageLoadFailed message={t("loadFailed")} onRetry={reload} />;
  return <Analysis userId={userId} summary={state.value} reload={reload} />;
}

function Analysis({
  userId,
  summary,
  reload,
}: {
  readonly userId: string;
  readonly summary: YakuAnswerSummary;
  readonly reload: () => Promise<void>;
}) {
  const styles = useStyles();
  const t = useTranslations("mypage.weakYaku");
  const tYaku = useTranslations("yakuNames");
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearFailed, setClearFailed] = useState(false);
  const analysis = analyzeYakuWeakness(summary);

  const clear = () => {
    setConfirming(false);
    setClearing(true);
    setClearFailed(false);
    void clearYakuAnswers(userId).then((result) => {
      setClearing(false);
      if ("error" in result) {
        setClearFailed(true);
        return;
      }
      void reload();
    });
  };

  return (
    <>
      <View style={styles.intro}>
        <Text style={styles.body}>
          {t("intro", { limit: YAKU_ANSWER_RECORD_LIMIT })}
        </Text>
        <Text style={styles.answers} testID="weak-yaku-answers">
          {t("answers", { count: analysis.answers })}
        </Text>
      </View>

      <View style={styles.section}>
        <SectionTitle>{t("weakTitle")}</SectionTitle>
        {!analysis.enough ? (
          <View style={styles.panel}>
            <Text style={styles.strong}>
              {t("notEnough", {
                remaining: MIN_ANSWERS_FOR_ANALYSIS - analysis.answers,
                min: MIN_ANSWERS_FOR_ANALYSIS,
              })}
            </Text>
            <Text style={styles.body}>{t("notEnoughHint")}</Text>
            <Button
              testID="weak-yaku-start-practice"
              onPress={() => router.push(practiceHref("yaku"))}
            >
              {t("startPractice")}
            </Button>
          </View>
        ) : analysis.weak.length === 0 ? (
          <View style={styles.panel}>
            <Text style={styles.body}>{t("none")}</Text>
          </View>
        ) : (
          analysis.weak.map((item) => (
            <View key={item.name} style={styles.panel} testID="weak-yaku-item">
              <Text style={styles.name}>
                {yakuLabel(item.name, (key) => tYaku(key))}
              </Text>
              {item.missesOften && (
                <Text style={styles.body}>
                  {t("missed", {
                    expected: item.expected,
                    missed: item.missed,
                  })}
                </Text>
              )}
              {item.picksWrongly && (
                <Text style={styles.body}>
                  {t("wrong", { wrong: item.wrong })}
                </Text>
              )}
              <PracticeTopicEntry
                topic={{ kind: "yaku", name: item.name }}
                requireYaku
                fallback={
                  <View style={styles.fallback}>
                    <Text style={styles.body}>{t("noProblems")}</Text>
                    <TextLink onPress={() => router.push(REFERENCE_YAKU_PATH)}>
                      {t("openReference")}
                    </TextLink>
                  </View>
                }
              />
            </View>
          ))
        )}
      </View>

      <View style={styles.section}>
        <SectionTitle>{t("criteriaTitle")}</SectionTitle>
        <Text style={styles.body}>
          {t("criteriaMissed", {
            minExpected: MIN_EXPECTED_FOR_MISSED,
            rate: Math.round(MISSED_RATE_THRESHOLD * 100),
          })}
        </Text>
        <Text style={styles.body}>
          {t("criteriaWrong", { minWrong: MIN_WRONG })}
        </Text>
        <Text style={styles.body}>{t("criteriaScoreOnly")}</Text>
        <Text style={styles.body}>{t("criteriaPrompted")}</Text>
      </View>

      <View style={styles.section}>
        <SectionTitle>{t("recordTitle")}</SectionTitle>
        <Text style={styles.body}>{t("recordWhat")}</Text>
        <Text style={styles.body}>
          {t("recordLimit", { limit: YAKU_ANSWER_RECORD_LIMIT })}
        </Text>
        {clearFailed && (
          <FormMessage tone="error">{t("clearFailed")}</FormMessage>
        )}
        {analysis.answers > 0 && (
          <View style={styles.clear}>
            <Button
              variant="danger"
              size="sm"
              testID="weak-yaku-clear"
              disabled={clearing}
              onPress={() => setConfirming(true)}
            >
              {t("clear")}
            </Button>
          </View>
        )}
      </View>

      <ConfirmationModal
        isOpen={confirming}
        title={t("clearConfirmTitle")}
        message={t("clearConfirmMessage")}
        confirmText={t("clearConfirm")}
        cancelText={t("clearCancel")}
        confirmVariant="danger"
        onConfirm={clear}
        onClose={() => setConfirming(false)}
        testID="weak-yaku-clear-confirm"
      />
    </>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    content: {
      gap: 32,
    },
    intro: {
      gap: 4,
    },
    section: {
      gap: 12,
    },
    panel: {
      gap: 8,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.panel,
      borderRadius: radius.panel,
      backgroundColor: colors.card,
    },
    name: {
      fontSize: 17,
      fontWeight: "700",
      color: colors.foreground,
    },
    strong: {
      fontSize: 15,
      lineHeight: 24,
      fontWeight: "600",
      color: colors.foreground,
    },
    answers: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.foreground,
    },
    body: {
      fontSize: 15,
      lineHeight: 24,
      color: colors.surface600,
    },
    fallback: {
      gap: 4,
      alignItems: "flex-start",
    },
    clear: {
      alignItems: "flex-start",
    },
  }),
);
