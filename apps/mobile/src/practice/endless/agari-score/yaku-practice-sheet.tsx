import { useContext } from "react";
import { View, Text } from "react-native";
import { useRouter } from "expo-router";
import { useTranslations } from "use-intl";
import { isOya } from "@mahjong-scoring/core";
import {
  YakuPracticeContext,
  useYakuPractice,
  type PracticeSheetProps,
} from "@mahjong-scoring/features/practice/use-yaku-practice";
import { yakuLabel } from "@mahjong-scoring/features/yaku/yaku-labels";
import { MYPAGE_PLAN_PATH } from "@mahjong-scoring/features/routes";
import { Button } from "../../../components/button";
import { useFocusAnchor } from "../../../components/scroll-into-view";
import { useRuleSettingsStore } from "../../../hooks/use-rule-settings-store";
import { SITE_URL } from "../../../lib/app-site-url";
import { colors } from "../../../lib/theme";
import {
  practiceQuotaSource,
  refreshAgariQuota,
} from "../../quota/use-practice-quota";
import { QuestionDisplay } from "../../components/question-display";
import { ResultDisplay } from "./result-display";
import { ScorePracticeAnswerForm } from "./score-practice-answer-form";

function Heading({ title }: { readonly title: string }) {
  const { ref, onLayout } = useFocusAnchor("start");
  return (
    <View ref={ref} onLayout={onLayout} collapsable={false}>
      <Text
        accessibilityRole="header"
        style={{
          fontWeight: "700",
          color: colors.surface900,
          textAlign: "center",
        }}
      >
        {title}
      </Text>
    </View>
  );
}

export function YakuPracticeSheet({
  name,
  close,
  children,
}: PracticeSheetProps) {
  const t = useTranslations("reference.yaku.practice");
  const router = useRouter();
  const title = t("title", {
    name: yakuLabel(name, useTranslations("yakuNames")),
  });
  const practice = useContext(YakuPracticeContext)!;
  const session = useYakuPractice(
    name,
    practice.origin,
    SITE_URL,
    useRuleSettingsStore.getState,
    practiceQuotaSource,
    refreshAgariQuota,
    practice.mode,
  );
  const {
    board,
    index,
    size,
    complete,
    quota,
    busy,
    failed,
    count,
    mode,
    next,
    submit,
    retry,
  } = session;
  const question = board.currentQuestion;
  const controls = failed ? (
    <Button onPress={count ? next : retry}>{t("retry")}</Button>
  ) : quota?.remaining === 0 ? (
    <View style={{ gap: 8 }}>
      <Text>{t("exhausted")}</Text>
      <Button
        onPress={() => {
          close();
          router.push(quota.signedIn ? MYPAGE_PLAN_PATH : "/sign-in");
        }}
      >
        {quota.signedIn ? t("plan") : t("login")}
      </Button>
    </View>
  ) : count > 0 ? (
    <View style={{ gap: 8 }}>
      <Button loading={busy} disabled={busy} onPress={next}>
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
  if (!question)
    return children(
      controls && (
        <View style={{ marginTop: 12, gap: 12 }}>
          <Text style={{ fontWeight: "700" }}>{title}</Text>
          {controls}
        </View>
      ),
    );
  return (
    <YakuPracticeContext.Provider value={null}>
      <View key={board.questionSeq} style={{ gap: 16, paddingVertical: 12 }}>
        <Heading title={title + " · " + index + "/" + size} />
        <QuestionDisplay question={question} />
        {board.isAnswered ? (
          <>
            <ResultDisplay
              question={question}
              userAnswer={board.userAnswer}
              result={board.judgementResult}
              {...mode}
            />
            {complete && (
              <Text style={{ fontWeight: "700", textAlign: "center" }}>
                {t("result", { total: size, correct: board.stats.correct })}
              </Text>
            )}
            {controls}
          </>
        ) : (
          <>
            <ScorePracticeAnswerForm
              onSubmit={submit}
              isTsumo={question.isTsumo}
              isOya={isOya(question.jikaze)}
              {...mode}
            />
            <Button variant="secondary" onPress={board.revealAnswer}>
              {t("reveal")}
            </Button>
          </>
        )}
        <Button variant="secondary" onPress={close}>
          {t("back")}
        </Button>
      </View>
    </YakuPracticeContext.Provider>
  );
}
