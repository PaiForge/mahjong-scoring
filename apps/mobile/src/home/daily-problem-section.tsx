import { useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslations } from "use-intl";
import { DEFAULT_RULE_SETTINGS } from "@mahjong-scoring/core";
import type { AgariProblemPayload, TableFormat } from "@mahjong-scoring/core";
import type { DailyProblemAnswerState } from "@mahjong-scoring/features/daily-problem/mobile-api";
import { buildDailyProblemQuestion } from "@mahjong-scoring/features/daily-problem/question";
import {
  HAI_SM_HEIGHT,
  REFERENCE_HAND_WIDTH,
} from "@mahjong-scoring/features/board/hand-layout";
import { dailyProblemHref } from "@mahjong-scoring/features/routes";

import { useAuth } from "../auth/use-auth";
import { AGARI_LABEL_HEIGHT, TehaiHand } from "../board/tehai-hand";
import { AutoScale } from "../components/auto-scale";
import { Button } from "../components/button";
import { Chip, chipForeground } from "../components/chip";
import { CheckIcon } from "../components/icons/icons";
import { usePullToRefresh } from "../components/screen-refresh";
import { SectionTitle } from "../components/section-title";
import {
  SkeletonBlock,
  SkeletonGroup,
  SkeletonText,
} from "../components/skeleton";
import { TextLink } from "../components/text-link";
import {
  fetchDailyProblem,
  subscribeDailyProblemAnswers,
} from "../daily-problem/daily-api";
import { panelFrameStyle } from "../lib/panel-styles";
import { radius } from "../lib/theme";
import { themed, useColors } from "../lib/use-theme";
import { useFocusRead } from "../lib/use-focus-read";
import { hiddenFromAccessibility } from "../lib/accessibility-hidden";

/**
 * ホームの「本日の問題」の節（web のダッシュボードの `DailyProblemSection`）
 * 本日の問題カード
 *
 * 全員に同じ和了形の点数計算 1 問（日課）への入口。ログイン中だけ今日の問題と
 * 自分の解答を読み、読めて今日の問題があるときだけ節を描く。読めなかった・
 * 今日は問題が無い・ゲストのときは何も出さない — ホームの主役は「次にやること」で、
 * 日課の失敗でホームを落とさない。
 *
 * 初めて読んでいる間は、同じ高さのスケルトン（{@link DailyProblemSkeleton}）を
 * 出しておく。「次にやること」の直下で最初の画面に入る位置なので、読めた瞬間に
 * カードが現れると下の節がまとめて押し下げられる。今日は問題が無い・読めなかった
 * ときだけはスケルトンが消えて詰まるが、どちらもまれで、問題がある日の
 * ずれを無くす方を採る。読み直し（前面に戻ったとき・引っ張って更新）は前の
 * カードを出したまま読むので、スケルトンは出ない。
 * ゲストには API も呼ばない（端末側に解答済みを残す仕組みが無く、初版はログイン
 * 中だけに出す）。
 *
 * 画面が前面に戻るたびに読み直す（`useFocusRead`）ので、出題画面で解いて
 * 戻ると解答済みの表示に替わる。引っ張って更新にも読み直しを登録する。
 *
 * カードは web と同じく手牌のプレビュー・状態の順。未解答なら緑の
 * 主ボタン「解く」（押して始める面）、解答済みなら正誤のチップ（正解は緑 +
 * チェック、不正解は灰。web の段級位状態バッジと同じ記号）と文字の操作「もう一度
 * 解く」（解き直しても記録は変わらないので、始める面にはしない）。手牌の
 * プレビューは解答の有無に依らず出す。
 *
 * 四麻と三麻は別々の 1 問で、ホームはモードに合う方だけを出す。三麻の問題が貯まる
 * までは三麻の「今日は問題が無い」日が続き、その間は節ごと出ない。
 */
export function DailyProblemSection({
  tableFormat,
}: {
  /** 四麻と三麻のどちらの本日の問題か */
  readonly tableFormat: TableFormat;
}) {
  const { status, user } = useAuth();
  const userId = status === "signedIn" ? user?.id : undefined;
  if (userId === undefined) return null;
  return (
    <AccountDailyProblemSection
      key={userId}
      userId={userId}
      tableFormat={tableFormat}
    />
  );
}

/** 本人の読み取り状態はアカウント変更時に破棄する。 */
function AccountDailyProblemSection({
  userId,
  tableFormat,
}: {
  readonly userId: string;
  readonly tableFormat: TableFormat;
}) {
  const { state, reload } = useFocusRead(
    useMemo(
      () => () => fetchDailyProblem(userId, tableFormat),
      [userId, tableFormat],
    ),
  );
  usePullToRefresh(reload);
  useEffect(
    () =>
      subscribeDailyProblemAnswers((owner) => {
        if (owner === userId) void reload();
      }),
    [reload, userId],
  );
  if (state.kind === "loading")
    return <DailyProblemSkeleton tableFormat={tableFormat} />;
  if (state.kind !== "loaded") return null;
  const { problem, answer } = state.value;
  if (problem === null) return null;
  return (
    <DailyProblemCard
      tableFormat={tableFormat}
      payload={problem.payload}
      answer={answer}
    />
  );
}

/** 節の見出し（「本日の問題」/「本日の問題（三麻）」） */
function DailyProblemTitle({
  tableFormat,
}: {
  readonly tableFormat: TableFormat;
}) {
  const t = useTranslations("dailyProblem");
  return (
    <SectionTitle>
      {tableFormat === "sanma" ? t("sanma.title") : t("title")}
    </SectionTitle>
  );
}

/** 今日の問題があるときのカード */
function DailyProblemCard({
  tableFormat,
  payload,
  answer,
}: {
  readonly tableFormat: TableFormat;
  readonly payload: AgariProblemPayload;
  readonly answer: DailyProblemAnswerState | null;
}) {
  const t = useTranslations("dailyProblem");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const colors = useColors();
  const styles = useStyles();
  // 手牌はルール設定に依らないので、プレビューは標準ルールで組み立てる。
  // 組み立てられなければプレビューだけ省き、カードは出す（web と同じ）
  const question = useMemo(() => {
    const built = buildDailyProblemQuestion(payload, DEFAULT_RULE_SETTINGS);
    return built.isOk() ? built.value : undefined;
  }, [payload]);
  const open = () => router.push(dailyProblemHref(tableFormat));

  return (
    <View style={styles.section} testID="home-daily-problem">
      <DailyProblemTitle tableFormat={tableFormat} />
      <View style={styles.card}>
        {question !== undefined && (
          <View style={styles.preview} {...hiddenFromAccessibility()}>
            <TehaiHand
              tehai={question.tehai}
              agariHai={question.agariHai}
              agariLabel={question.isTsumo ? tCommon("tsumo") : tCommon("ron")}
            />
          </View>
        )}
        {answer === null ? (
          <Button
            size="lg"
            fullWidth
            onPress={open}
            testID="home-daily-problem-start"
          >
            {t("card.start")}
          </Button>
        ) : (
          <View style={styles.answered}>
            <Chip
              tone={answer.isCorrect ? "success" : "neutral"}
              icon={
                answer.isCorrect ? (
                  <CheckIcon
                    size={14}
                    color={chipForeground("success", colors)}
                  />
                ) : undefined
              }
            >
              {answer.isCorrect
                ? t("card.answeredCorrect")
                : t("card.answeredIncorrect")}
            </Chip>
            <TextLink onPress={open} testID="home-daily-problem-review">
              {t("card.review")}
            </TextLink>
          </View>
        )}
      </View>
    </View>
  );
}

/** 手牌のプレビューの行の高さ（`TehaiHand` の和了牌ラベル付きと同じ） */
const PREVIEW_NATURAL_HEIGHT = HAI_SM_HEIGHT + AGARI_LABEL_HEIGHT;

/**
 * 読み込み中のカード（見出し・手牌の帯・「解く」のボタン）
 *
 * 高さは未解答のカードと同じ決め方で組む: 手牌は `TehaiHand` と同じ基準の幅と
 * 高さの `AutoScale`、ボタンは `Button` の `lg` と同じ上下の余白・枠・文字。
 * 解答済みのカード（チップと文字の操作）はこれより低いので、解答済みの人では
 * 読めたときに少し詰まる。
 */
function DailyProblemSkeleton({
  tableFormat,
}: {
  readonly tableFormat: TableFormat;
}) {
  const styles = useStyles();
  return (
    <View style={styles.section} testID="home-daily-problem-loading">
      <DailyProblemTitle tableFormat={tableFormat} />
      <SkeletonGroup style={styles.card}>
        <SkeletonBlock style={styles.previewSkeleton}>
          <AutoScale
            referenceWidth={REFERENCE_HAND_WIDTH}
            naturalHeight={PREVIEW_NATURAL_HEIGHT}
          >
            <View style={{ width: REFERENCE_HAND_WIDTH }} />
          </AutoScale>
        </SkeletonBlock>
        <SkeletonBlock style={styles.buttonSkeleton}>
          <SkeletonText fontSize={16} fontWeight="700" width={0} />
        </SkeletonBlock>
      </SkeletonGroup>
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    section: {
      gap: 16,
    },
    card: {
      ...panelFrameStyle(colors),
      padding: 20,
      gap: 16,
    },
    preview: {
      overflow: "hidden",
      borderRadius: radius.lg,
      backgroundColor: colors.table,
      padding: 12,
    },
    previewSkeleton: {
      padding: 12,
    },
    // Button の lg と同じ上下の余白 + 1px の枠
    buttonSkeleton: {
      paddingVertical: 14 + 1,
      alignItems: "center",
    },
    answered: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
  }),
);
