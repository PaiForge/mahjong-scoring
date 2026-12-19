import {
  useCallback,
  useEffect,
  useEffectEvent,
  useState,
  type ReactNode,
} from "react";
import {
  AppState,
  Pressable,
  StyleSheet,
  Text,
  View,
  type AppStateStatus,
} from "react-native";
import { useIsFocused } from "expo-router";
import { useTranslations } from "use-intl";
import type {
  GameSessionState,
  TimerControl,
} from "@mahjong-scoring/features/session/use-timed-session";
import { useChallengeClock } from "@mahjong-scoring/features/session/use-challenge-clock";
import { useOnFinished } from "@mahjong-scoring/features/session/use-on-finished";
import { useQuitPause } from "@mahjong-scoring/features/session/use-quit-pause";

import { BoardBleedProvider } from "../../board/board-bleed";
import { ConfirmationModal } from "../../components/confirmation-modal";
import { useCloseSession } from "../../hooks/use-close-session";
import { useHardwareBack } from "../../hooks/use-hardware-back";
import { useJudgementHaptics } from "../../hooks/use-judgement-haptics";
import { PauseIcon, PlayIcon } from "../../components/icons/icons";
import {
  Screen,
  SCREEN_CONTENT_GAP,
  type ScreenHandle,
} from "../../components/screen";
import { SessionColumn } from "../../components/session-panes";
import { TextLink } from "../../components/text-link";
import { showToast } from "../../components/toast";
import { useContentColumnMargin } from "../../layout";
import { borderWidth, withAlpha } from "../../lib/theme";
import { themed, useColors } from "../../lib/use-theme";
import { CountdownProvider } from "./countdown-cover";
import { QuizTimer } from "./quiz-timer";
import { ScoreCounter } from "./score-counter";
import type { MenuKind } from "@mahjong-scoring/features/practice-menu-types";
import { HandPresentationNotice } from "./hand-presentation-notice";

interface ChallengeShellProps {
  readonly title: string;
  readonly gameSession: GameSessionState;
  readonly timerControl: TimerControl;
  readonly variant: MenuKind;
  /**
   * 中止したときに見せる説明画面。モーダルを閉じて下の画面へ戻り、下が同じ説明画面なら
   * `?variant=` をこれに合わせる。下に何も無いときだけここへ置き換える（`useCloseSession`）
   */
  readonly exitHref: string;
  /** 終わったときに呼ぶ（経過時間を渡す）。結果画面への遷移は呼び出し側が持つ */
  readonly onFinish: (elapsedMs: number) => void;
  /** 盤面が表示を切り替えたときに先頭へ戻すための ScrollView の参照 */
  readonly scrollRef: React.RefObject<ScreenHandle | null>;
  readonly children: ReactNode;
}

/**
 * 残りライフ（ハート）
 *
 * チャレンジの画面を練習の外で見せる場所（「このアプリについて」の
 * プレビュー）も同じものを描くため公開している。
 */
export function LifeIndicator({
  remainingLives,
  mistakeLimit,
}: {
  readonly remainingLives: number;
  readonly mistakeLimit: number;
}) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.lives}>
      {Array.from({ length: mistakeLimit }, (_, i) => (
        <Text
          key={i}
          style={[
            styles.heart,
            { color: i < remainingLives ? colors.red500 : colors.surface200 },
          ]}
        >
          ♥
        </Text>
      ))}
    </View>
  );
}

/**
 * チャレンジの画面の枠
 * チャレンジシェル
 *
 * web の `ChallengeShell` と同じ並び: 見出し → タイマー・一時停止・ライフ →
 * 盤面 → 正誤カウンタ → 中止。一時停止の間は盤面だけを覆って隠す（web は
 * ぼかすが、RN にはぼかしが無いため白で覆う — どちらも一時停止中に問題を
 * 読ませない）。開始時の 3, 2, 1 のカウントダウンは、盤面のうち問題の部分
 * （手牌・役名等）だけを `CountdownCover` で隠し、その場所に数を出す。問いと
 * 回答欄は見せたまま（回答欄は盤面が disabled にする）。
 *
 * モバイル固有の扱い:
 * - ヘッダーの左端に ×（中止）を置く。解答中は戻る先が無く「閉じる」
 *   なので矢印ではなく × にする
 * - アプリが裏に回ったら一時停止する（電話・通知で時間を失わない）
 * - Android の戻るボタンは中止の確認を開く（押しただけで記録を失わない）
 */
export function ChallengeShell({
  title,
  gameSession,
  timerControl,
  variant,
  exitHref,
  onFinish,
  scrollRef,
  children,
}: ChallengeShellProps) {
  const styles = useStyles();
  const colors = useColors();
  const tc = useTranslations("challenge");
  const tq = useTranslations("challenge.quit");
  const closeSession = useCloseSession(exitHref);
  const [isQuitOpen, setIsQuitOpen] = useState(false);

  const { remainingSeconds, elapsedMs } = useChallengeClock({
    gameSession,
    timerControl,
  });
  const { pauseForQuit, resumeAfterQuit } = useQuitPause(gameSession);

  // 終わった瞬間の経過時間で 1 回だけ結果へ送る
  useOnFinished(gameSession.finalResult, () => onFinish(elapsedMs));

  useJudgementHaptics(gameSession.correctCount, gameSession.incorrectCount);

  const openQuit = useCallback(() => {
    pauseForQuit();
    setIsQuitOpen(true);
  }, [pauseForQuit]);

  const cancelQuit = useCallback(() => {
    setIsQuitOpen(false);
    resumeAfterQuit();
  }, [resumeAfterQuit]);

  const confirmQuit = useCallback(() => {
    setIsQuitOpen(false);
    closeSession();
    showToast(tq(`${variant}.toast`));
  }, [closeSession, tq, variant]);

  useHardwareBack(openQuit);

  // 購読は 1 度だけ張り、裏に回った時点の最新の状態で判定する。止めるのは
  // 実行中だけ（togglePause は切り替えなので、一時停止中に呼ぶと再開してしまう）
  const onAppStateChange = useEffectEvent((state: AppStateStatus) => {
    if (
      state !== "active" &&
      !gameSession.isPaused &&
      !gameSession.isFinished &&
      !gameSession.isCountingDown
    ) {
      gameSession.togglePause();
    }
  });

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) =>
      onAppStateChange(state),
    );
    return () => sub.remove();
  }, []);

  // 画面が手前から外れたとき（外部のリンクで別の画面が積まれた等）も止める。
  // 止めないと裏で時計が進み、時間切れの結果画面への replace が手前の画面を
  // 置き換える。カウントダウン中に外れたら、始まった時点で止める
  const columnMargin = useContentColumnMargin();
  const isFocused = useIsFocused();
  const isRunning =
    !gameSession.isPaused &&
    !gameSession.isFinished &&
    !gameSession.isCountingDown;
  const pauseInBackground = useEffectEvent(() => gameSession.togglePause());
  useEffect(() => {
    if (!isFocused && isRunning) pauseInBackground();
  }, [isFocused, isRunning]);

  return (
    <View style={styles.root}>
      {/* ヘッダーの × は中止（確認を挟む）。Android の戻るボタンと同じ */}
      <Screen
        ref={scrollRef}
        title={title}
        back
        backIcon="close"
        onBack={openQuit}
      >
        <View style={styles.status}>
          <View style={styles.timerGroup}>
            <QuizTimer
              timeRemaining={remainingSeconds}
              progress={elapsedMs / 1000 / gameSession.timeLimit}
            />
            <Pressable
              testID="pause-toggle"
              onPress={gameSession.togglePause}
              disabled={gameSession.isCountingDown || gameSession.isFinished}
              accessibilityRole="button"
              accessibilityLabel={
                gameSession.isPaused ? tc("resume") : tc("pause")
              }
              hitSlop={8}
              style={({ pressed }) => [
                styles.pauseButton,
                pressed && styles.pauseButtonPressed,
                gameSession.isCountingDown && styles.disabled,
              ]}
            >
              {gameSession.isPaused ? (
                <PlayIcon size={16} color={colors.surface500} />
              ) : (
                <PauseIcon size={16} color={colors.surface500} />
              )}
            </Pressable>
          </View>
          <LifeIndicator
            remainingLives={gameSession.remainingLives}
            mistakeLimit={gameSession.mistakeLimit}
          />
        </View>

        <View>
          {/* 開始前のカウントダウンは盤面が問題の部分だけを覆う（CountdownCover）。
              時計・ライフ・問い・回答欄・正誤の数・中止は見せたままにする */}
          <CountdownProvider
            value={
              gameSession.isCountingDown ? gameSession.countdownValue : null
            }
          >
            <BoardBleedProvider>{children}</BoardBleedProvider>
          </CountdownProvider>
          {gameSession.isPaused && (
            <View
              style={[
                styles.pauseOverlay,
                // 手牌の帯は広い窓で本文の列の外まで伸びるので、覆いも同じだけ伸ばす
                columnMargin > 0 && {
                  left: styles.pauseOverlay.left - columnMargin,
                  right: styles.pauseOverlay.right - columnMargin,
                },
              ]}
            >
              <Pressable
                testID="pause-overlay-resume"
                onPress={gameSession.togglePause}
                accessibilityRole="button"
                accessibilityLabel={tc("resume")}
                style={({ pressed }) => [
                  styles.resumeButton,
                  pressed && styles.resumeButtonPressed,
                ]}
              >
                <PlayIcon size={48} color={colors.surface700} />
              </Pressable>
            </View>
          )}
        </View>

        {/* 盤面に続く本文は、手牌と解答欄を横に並べたときも本文の列に収める
            （間隔は `Screen` の本文の間隔と同じ） */}
        <SessionColumn gap={SCREEN_CONTENT_GAP}>
          <HandPresentationNotice />

          <View style={styles.footer}>
            <ScoreCounter
              correct={gameSession.correctCount}
              incorrect={gameSession.incorrectCount}
            />
            <TextLink onPress={openQuit}>{tc("quitButton")}</TextLink>
          </View>
        </SessionColumn>
      </Screen>

      <ConfirmationModal
        isOpen={isQuitOpen}
        title={tq(`${variant}.title`)}
        message={tq("message")}
        confirmText={tq("confirm")}
        cancelText={tq("cancel")}
        confirmVariant="danger"
        onConfirm={confirmQuit}
        onClose={cancelQuit}
      />
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    root: {
      flex: 1,
    },
    status: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    timerGroup: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    pauseButton: {
      padding: 6,
      borderRadius: 10,
    },
    pauseButtonPressed: {
      backgroundColor: colors.surface100,
    },
    disabled: {
      opacity: 0.4,
    },
    lives: {
      flexDirection: "row",
      gap: 2,
    },
    heart: {
      fontSize: 16,
    },
    // 不透明にして盤面を隠す。透けると時計を止めたまま問題を考えられる
    // （web は盤面をぼかす）
    // 盤面は画面端まで広がる（BoardBleedProvider。手牌の帯は -16 の余白で
    // 本文の外へ出る）ので、覆いも同じだけ左右へ広げ、角も丸めない。枠の内側
    // だけを覆うと、はみ出した帯が覆いの両脇に残る
    pauseOverlay: {
      ...StyleSheet.absoluteFill,
      left: -16,
      right: -16,
      backgroundColor: colors.card,
      alignItems: "center",
      justifyContent: "center",
    },
    // 押しても大きさを変えず、地の色だけを変える（web の hover と同じ）
    resumeButton: {
      borderRadius: 9999,
      backgroundColor: withAlpha(colors.card, 0.9),
      borderWidth: borderWidth.panel,
      borderColor: colors.panel,
      padding: 16,
    },
    resumeButtonPressed: {
      backgroundColor: colors.surface100,
    },
    footer: {
      marginTop: 8,
      gap: 32,
    },
  }),
);
