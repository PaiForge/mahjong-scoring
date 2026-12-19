import type { ReactNode, RefObject } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslations } from "use-intl";

import { BoardBleedProvider } from "../../board/board-bleed";
import { Button } from "../../components/button";
import { Divider } from "../../components/divider";
import { useCloseSession } from "../../hooks/use-close-session";
import { InfinityIcon, PlayIcon } from "../../components/icons/icons";
import { Screen, type ScreenHandle } from "../../components/screen";
import { SessionColumn } from "../../components/session-panes";
import { useJudgementHaptics } from "../../hooks/use-judgement-haptics";
import { TextLink } from "../../components/text-link";
import { showToast } from "../../components/toast";
import { themed, useColors } from "../../lib/use-theme";
import { ScoreCounter } from "./score-counter";
import type { MenuKind } from "@mahjong-scoring/features/practice-menu-types";
import { HandPresentationNotice } from "./hand-presentation-notice";

interface TrainingShellProps {
  readonly title: string;
  readonly variant: MenuKind;
  readonly correctCount: number;
  readonly totalCount: number;
  /** チャレンジ（本番）の制限時間とミス上限。チャレンジへの誘いに添える */
  readonly challengeRules: {
    readonly timeLimit: number;
    readonly mistakeLimit: number;
  };
  /** チャレンジ（本番）の画面のパス */
  readonly challengeHref: string;
  /**
   * 終了したときに見せる説明画面。モーダルを閉じて下の画面へ戻り、下が同じ説明画面なら
   * `?variant=` をこれに合わせる。下に何も無いときだけここへ置き換える（`useCloseSession`）
   */
  readonly exitHref: string;
  readonly onReveal: () => void;
  readonly revealDisabled: boolean;
  readonly isRevealed: boolean;
  readonly isHolding: boolean;
  readonly onProceed: () => void;
  /**
   * 練習名の右隣に置くヘルプ（「?」と説明のモーダル）
   *
   * 盤面を見ても読み取れない出題のルールを置く。チャレンジでは使わない
   * （モーダルを開いている間も時計は止まらない）ためトレーニングだけが持つ。
   */
  readonly help?: ReactNode;
  /** 模試の末尾に置く本番の試験の開始導線（模試だけ） */
  readonly examStart?: ReactNode;
  readonly scrollRef: RefObject<ScreenHandle | null>;
  readonly children: ReactNode;
}

/**
 * トレーニングの画面の枠
 * トレーニングシェル
 *
 * web の `TrainingShell` と同じ並び: 見出し → 盤面 → 正誤カウンタ →
 * わからない / 終了する → チャレンジへの誘い。
 *
 * web と違い、答え合わせ（回答後・「わからない」の後）の「次の問題へ」は画面の
 * 下端の帯に固定し、答え合わせでは押せない「わからない」を出さない（和了形・
 * 聴牌形の点数計算と同じ。帯の規則は `FooterAction` の TSDoc）。盤面の資料の面を
 * 読み進めても、末尾まで送らずに進める。回答中の帯は、送信ボタンを持つ盤面だけが
 * 出す（`useFooterAction`）。
 * 時計もライフも無く、記録も残らない。ヘッダーの × は下端の「終了する」と
 * 同じく説明画面へ戻る（記録が無いので確認は挟まない）。
 *
 * 模試（`variant="exam"`）は「模試を受験中」の印の下に、本番の試験への誘い
 * （`examStart`。受験ゲートが資格に応じて出し分ける）を置く（web と同じ）。
 */
export function TrainingShell({
  title,
  variant,
  correctCount,
  totalCount,
  challengeRules,
  challengeHref,
  exitHref,
  onReveal,
  revealDisabled,
  isRevealed,
  isHolding,
  onProceed,
  help,
  examStart,
  scrollRef,
  children,
}: TrainingShellProps) {
  const styles = useStyles();
  const colors = useColors();
  const tt = useTranslations("training");
  const tp = useTranslations("practice");
  const tExam = useTranslations("examTraining");
  const router = useRouter();
  const closeSession = useCloseSession(exitHref);
  const isExam = variant === "exam";
  // 答え合わせのために止まっている（回答後・「わからない」の後）
  const isStopped = isHolding || isRevealed;
  useJudgementHaptics(correctCount, totalCount - correctCount);

  // 終えたことを知らせてから説明画面へ戻す（web と同じく、模試は模試の文言）
  const exit = () => {
    closeSession();
    showToast(isExam ? tExam("exitToast") : tt("exitToast"));
  };

  return (
    <Screen
      ref={scrollRef}
      title={title}
      titleAction={help}
      back
      backIcon="close"
      onBack={exit}
      contentStyle={styles.content}
      footer={
        isStopped ? (
          <Button
            size="lg"
            fullWidth
            onPress={onProceed}
            testID="training-next"
          >
            {tt("nextButton")}
          </Button>
        ) : undefined
      }
    >
      <BoardBleedProvider flushTop>{children}</BoardBleedProvider>

      {/* 盤面に続く本文は、手牌と解答欄を横に並べたときも本文の列に収める
          （間隔は本文の `gap` と同じ） */}
      <SessionColumn gap={styles.content.gap}>
        <HandPresentationNotice />

        <ScoreCounter
          correct={correctCount}
          incorrect={totalCount - correctCount}
        />

        <View style={styles.actions}>
          {!isStopped && (
            <View style={revealDisabled && styles.disabled}>
              <TextLink onPress={revealDisabled ? () => undefined : onReveal}>
                {tt("revealButton")}
              </TextLink>
            </View>
          )}
          <TextLink onPress={exit}>{tt("exitButton")}</TextLink>
        </View>

        <View style={styles.cta}>
          <Divider />
          <View style={styles.ctaLead}>
            <View style={styles.modeRow}>
              <InfinityIcon size={14} color={colors.surface400} />
              <Text style={styles.mode}>
                {isExam ? tExam("modeActive") : tt("modeActive")}
              </Text>
            </View>
            {!isExam && (
              <Text style={styles.prompt}>{tt("challengePrompt")}</Text>
            )}
            {isExam && examStart !== undefined && (
              <Text style={styles.prompt}>{tExam("realExamPrompt")}</Text>
            )}
          </View>
          {isExam && examStart !== undefined && (
            <View style={styles.examStart}>{examStart}</View>
          )}
          {!isExam && (
            <>
              <Button
                size="lg"
                fullWidth
                icon={<PlayIcon size={16} color={colors.actionForeground} />}
                onPress={() => router.replace(challengeHref)}
              >
                {tt("challengeButton")}
              </Button>
              <Text style={styles.hint}>
                {tp("modeChallengeHint", challengeRules)}
              </Text>
            </>
          )}
        </View>
      </SessionColumn>
    </Screen>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    content: {
      gap: 32,
    },
    actions: {
      alignItems: "center",
      gap: 20,
    },
    disabled: {
      opacity: 0.5,
    },
    cta: {
      gap: 12,
      alignItems: "center",
    },
    examStart: {
      alignSelf: "stretch",
    },
    ctaLead: {
      marginTop: 20,
      alignItems: "center",
      gap: 4,
    },
    modeRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    mode: {
      fontSize: 12,
      color: colors.surface400,
    },
    prompt: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.surface900,
    },
    hint: {
      fontSize: 12,
      color: colors.surface400,
      textAlign: "center",
    },
  }),
);
