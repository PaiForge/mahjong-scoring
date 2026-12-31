import { useCallback, useMemo, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  useAnswerRecord,
  type DailyAnswerPending,
  type DailyAnswerSaveResult,
} from "@mahjong-scoring/features/daily-problem/use-answer-record";
import { isDailyAnswerSaveProblem } from "@mahjong-scoring/features/daily-problem/save-status";
import { StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import { isOya, tableFormatOfPayload } from "@mahjong-scoring/core";
import { questionAnswerRules } from "@mahjong-scoring/features/practice/score/question-double-yakuman";
import { answerModeKey } from "@mahjong-scoring/features/practice/score/answer-mode";
import { useQuestionAnswerMode } from "@mahjong-scoring/features/practice/score/use-question-answer-mode";
import type {
  AgariProblemPayload,
  JudgementResult,
  RuleSettings,
  TableFormat,
  UserAnswer,
} from "@mahjong-scoring/core";
import { buildDailyAnswerDetail } from "@mahjong-scoring/features/daily-problem/build-answer-detail";
import type {
  DailyProblemAnswerState,
  MobileDailyProblemResponse,
} from "@mahjong-scoring/features/daily-problem/mobile-api";
import {
  buildDailyProblemQuestion,
  judgeDailyProblemAnswer,
} from "@mahjong-scoring/features/daily-problem/question";

import { APP_VERSION } from "../app-version/app-version";
import { useAuth } from "../auth/use-auth";
import { BoardBleedProvider } from "../board/board-bleed";
import { SessionColumn, SessionPanes } from "../components/session-panes";
import { TehaiMentsuBreakdown } from "../board/tehai-mentsu-breakdown";
import { AgariTehaiPatternNotes } from "../board/tehai-pattern-notes";
import { LoadFailed, LoadingIndicator } from "../components/load-state";
import { Screen, type ScreenHandle } from "../components/screen";
import { usePullToRefresh } from "../components/screen-refresh";
import { SectionTitle } from "../components/section-title";
import { TextLink } from "../components/text-link";
import { useLiveRegion } from "../hooks/use-live-region";
import { useCloseSession } from "../hooks/use-close-session";
import {
  useKoTsumoInput,
  useScoreInput,
} from "../hooks/use-display-settings-store";
import { useOpenFromModal } from "../hooks/use-open-from-modal";
import { useRuleSettingsStore } from "../hooks/use-rule-settings-store";
import { useTableMode, useTableModeStore } from "../hooks/use-table-mode";
import { hapticJudgement } from "../lib/haptics";
import { themed } from "../lib/use-theme";
import { useFocusRead } from "../lib/use-focus-read";
import { QuestionDisplay } from "../practice/components/question-display";
import { QuestionPrompt } from "../practice/components/question-prompt";
import { useAgariScoreSettingsStore } from "../hooks/use-score-settings-store";
import {
  AnswerSettings,
  useSavedAnswerMode,
} from "../practice/endless/answer-settings";
import { ResultDisplay } from "../practice/endless/agari-score/result-display";
import { YakuPracticeContext } from "@mahjong-scoring/features/practice/use-yaku-practice";
import { ScorePracticeAnswerForm } from "../practice/endless/agari-score/score-practice-answer-form";
import { PracticalPracticeCard } from "../practice/components/practical-practice-card";
import { fetchDailyProblem, sendDailyProblemAnswer } from "./daily-api";

/** 閉じた後に見せる画面。履歴が無い（ディープリンクで開いた）ときはホームへ */
const EXIT_HREF = "/";

/**
 * 1 回の解答。「わからない」で正解を開示したときはどちらも undefined
 * 本日の問題解答
 */
interface DailyProblemAttempt {
  readonly userAnswer?: UserAnswer;
  readonly result?: JudgementResult;
}

/**
 * 本日の問題の出題画面（web の `/daily-problem` と `/daily-problem/sanma`）
 * 本日の問題画面
 *
 * 四麻と三麻は別々の 1 問で、どちらを出すかはルートが決める（アプリの四麻 / 三麻の
 * モードは見ない。リンクで開いたときも、そのパスの問題が出る）。
 *
 * 解答中の画面と同じく `(session)` の全画面のモーダルで出し、ヘッダー左の × で
 * 閉じて下の画面（ホーム）へ戻る（`useCloseSession`。ディープリンクで直接開いた
 * ときはホームへ置き換える）。問題と自分の解答はこの画面で読み、表示のたびと
 * 引っ張って更新で読み直す。読み直しに失敗しても、前に読めた盤面は出したまま
 * にする（解いている途中の盤面を失敗の表示で消さない）。
 *
 * ゲストは API を呼ばず、問題を出さない（ホームのカードもログイン中だけ。
 * 端末側に解答済みを残す仕組みが無い）。読めなかった・今日は問題が無いときは
 * 問題なしと読込失敗を区別し、失敗では再読込を案内する。
 */
export function DailyProblemScreen({
  tableFormat,
}: {
  /** 四麻と三麻のどちらの本日の問題か */
  readonly tableFormat: TableFormat;
}) {
  const { status, user } = useAuth();
  const userId = status === "signedIn" ? user?.id : undefined;
  return (
    <AccountDailyProblemScreen
      key={userId ?? status}
      tableFormat={tableFormat}
      userId={userId}
      loading={status === "loading"}
    />
  );
}

/** 読込済みの盤面と解答はアカウントごとに持つ。 */
function AccountDailyProblemScreen({
  tableFormat,
  userId,
  loading,
}: {
  readonly tableFormat: TableFormat;
  readonly userId?: string;
  readonly loading: boolean;
}) {
  const styles = useStyles();
  const t = useTranslations("dailyProblem");
  const close = useCloseSession(EXIT_HREF);
  const scrollRef = useRef<ScreenHandle>(null);
  // ゲスト（とログインの状態を読んでいる間）は read を渡さず、API を呼ばない
  const { state, reload } = useFocusRead(
    useMemo(
      () =>
        userId === undefined
          ? undefined
          : () => fetchDailyProblem(userId, tableFormat),
      [userId, tableFormat],
    ),
  );
  usePullToRefresh(reload);
  // 読み直しの失敗で、出している盤面を消さない（最後に読めた値を持ち続ける。
  // 描画中に前の描画の値から更新する、React の「前の props から導く state」の形）
  const [lastLoaded, setLastLoaded] = useState<
    MobileDailyProblemResponse | undefined
  >(undefined);
  if (state.kind === "loaded" && state.value !== lastLoaded)
    setLastLoaded(state.value);
  const latest = state.kind === "loaded" ? state.value : lastLoaded;
  const loaded = userId === undefined ? undefined : latest;
  const waiting = loading || (userId !== undefined && state.kind === "loading");

  const body = (() => {
    if (waiting) return <LoadingIndicator />;
    if (state.kind === "failed" && loaded === undefined)
      return (
        <LoadFailed
          message={t("board.loadFailed")}
          retry={{ label: t("board.reload"), onPress: () => void reload() }}
        />
      );
    if (loaded === undefined || loaded.problem === null || userId === undefined)
      return <Text style={styles.notice}>{t("board.unavailable")}</Text>;
    return (
      <DailyProblemBoard
        // 日をまたいで読み直したら別の問題なので、解答の状態ごと作り直す
        key={loaded.day}
        userId={userId}
        day={loaded.day}
        payload={loaded.problem.payload}
        initialAnswer={loaded.answer ?? undefined}
        scrollToTop={() => scrollRef.current?.scrollToTop()}
        onClose={close}
        onReload={reload}
      />
    );
  })();

  return (
    <Screen
      ref={scrollRef}
      title={tableFormat === "sanma" ? t("sanma.title") : t("title")}
      back
      backIcon="close"
      onBack={close}
      contentStyle={styles.content}
    >
      {body}
    </Screen>
  );
}

/**
 * 本日の問題の盤面
 * 本日の問題盤面
 *
 * 全員に同じ和了形の点数計算 1 問を、和了形の点数計算の盤面と同じ表示部品で
 * 解かせる（盤面 → 出題文 → 回答欄 → 「わからない」、答え合わせでは面子分解 →
 * 結果表 → 「もっと解く」）。
 *
 * @design 回数制限を通さず、保存 API にも送らず、盤面はローカルの state で持つ
 * 出題の許可（`beginPracticeQuestion` / `usePracticeQuota`）を取らず、出した問題を
 * 練習の問題の保存 API（`practice-problems`）にも送らない。全員に同じ 1 問なので、
 * 何度開いても無料枠の抜け道にならない。和了形の点数計算の単一ストア
 * （`useAgariScoreStore`）も、無限訓練のシェル（`useEndlessBoardShell`）も使わない —
 * 共有すると無限訓練の成績・出題中の問題と混ざるため。解答の状態はこの部品の
 * `useState` だけに置く。手牌の見せ方の設定（`HandPresentationProvider`）も
 * 通さない（全員に同じ盤面を同じ形で見せる）。
 *
 * @design 解答済みでも同じ盤面をもう一度解ける。記録は変わらない
 * 見直しを禁じる理由が無いので、解答済み（`initialAnswer`）でも盤面はそのまま出す。
 * 日付・解答済み・記録済みの案内は盤面に足さない — 和了形の点数計算と同じ並びに
 * 保つため。知らせるのは記録できなかったときだけ（`isDailyAnswerSaveProblem`）。記録の API は、この盤面を
 * 開いてから最初の回答または「わからない」で記録する（「わからない」は
 * 不正解）。サーバーは最初の解答だけを残し、日付をまたいで届いた解答（前日に
 * 開いたまま今日解いたもの）は `staleDay` で弾いて記録しない — 前日の問題を今日の
 * 解答として残さない。送信の失敗（通信・`staleDay`・ユーザー名未設定）は答え合わせを
 * 止めず、その旨を示す。通信失敗は最初の正誤を端末に預け、同じ内容を再送する。
 *
 * 問題は端末のルール設定（設定画面の麻雀ルール。端末ローカル）で組み立て、採点も
 * 同じ設定で行う（`buildDailyProblemQuestion` / `judgeDailyProblemAnswer`。回答する
 * 項目（役・翻数と符・5翻以上の翻数・満貫以上の符）は和了形の点数計算の設定に
 * 揃え、回答欄・採点・結果表に同じ値を渡す）。出題する盤面はどの設定でも
 * 正解が変わらないものに絞ってある。組み立てに失敗したら（保存形式と現行の
 * ルールの食い違い等）「出題できない」とだけ出す。
 *
 * @design 三麻かどうかは盤面から決め、アプリのモードは見ない（web と同じ）
 * 三麻の盤面は端末の三麻のルール（天鳳 / 雀魂。設定の「三麻で使うルール」）で組み立て、
 * 採点・記録も三麻になる。答え合わせの中の関連する練習（役・符の 3 問練習）は四麻の
 * 保存問題から引くので、三麻では入口を出さない（和了形の点数計算と同じ）。「もっと解く」の
 * カードだけは、押した先（和了形の点数計算の設定）が今のモードで始まるので、モードに合わせる。
 *
 * @design 回答する項目は解答前だけヘッダー右から切り替えられる
 * 和了形の点数計算の play と同じ {@link AnswerSettings} を出し、同じ設定ストアへ
 * 書く（設定画面へ行って戻らずに済む）。切り替えはその問題から効き、回答欄は
 * `answerModeKey` を key にして作り直す（入力はやり直し）。記録されるのは最初の
 * 解答とそのときの答え方なので、解答前の切り替えは設定画面で変えてから開くのと
 * 同じで、記録の抜け道にならない。練習と違って答え合わせ中はボタンを出さない —
 * 次の問題が無く、切り替えても効くのは次の練習からで、この画面には何も起きない
 * ため。表示中の答え合わせは `useQuestionAnswerMode` で判定したときの答え方の
 * まま描く。ボタンはヘッダーの登録口（`HeaderIconButton`）が `Screen` の子孫から
 * 登録できるので、解答の状態を持つこの盤面に置く（画面へ状態を持ち上げない）。
 *
 * 答え合わせのあとは「もっと解く」の節に、練習一覧と同じ和了形の点数計算のカード
 * （`PracticalPracticeCard`。手牌のプレビュー・説明・今日の残り回数。押すとモーダルを
 * 閉じてから説明画面を積む `useOpenFromModal`）と、ホームへ戻る操作を置く。ホームから来た導線なので
 * 料金への誘いは控えめにしたい（web は料金のリンクを使い切ったときだけ出す）が、
 * アプリの `PracticeEntryQuota` はもともと料金への導線を持たない（審査ガイドライン
 * 3.1.1。Pro の案内はペイウォールとプラン画面）ので、そのまま置けば足りる。
 * Pro・付与の利用者には既存の「回数無制限」の帯がそのまま出る。
 */
function DailyProblemBoard({
  userId,
  day,
  payload,
  initialAnswer,
  scrollToTop,
  onClose,
  onReload,
}: {
  /** 解答を記録する名義（読んだときのログイン中のユーザー） */
  readonly userId: string;
  /** 問題の日付（JST の `YYYY-MM-DD`）。記録の API へそのまま送る */
  readonly day: string;
  /** 今日の問題の盤面。三麻の盤面なら三麻の本日の問題として扱う */
  readonly payload: AgariProblemPayload;
  /** 今日すでに解答していればその記録（最初の解答） */
  readonly initialAnswer: DailyProblemAnswerState | undefined;
  /** 本文を先頭へ戻す（回答・開示で表示が切り替わったとき） */
  readonly scrollToTop: () => void;
  /** 画面を閉じる（「ホームへ戻る」） */
  readonly onClose: () => void;
  readonly onReload: () => Promise<void>;
}) {
  const styles = useStyles();
  const t = useTranslations("dailyProblem");
  const tScore = useTranslations("agariScore");
  const tTraining = useTranslations("training");
  const openFromModal = useOpenFromModal();
  // ストアの状態は RuleSettings の全項目を持つ（setter を足した形）。参照は値が
  // 変わったときだけ変わるので、そのまま組み立ての依存にする
  const settings: RuleSettings = useRuleSettingsStore();
  const tableFormat = tableFormatOfPayload(payload);
  const sanmaRule = useTableModeStore((s) => s.sanmaRule);
  const { tableFormat: modeFormat } = useTableMode();
  const built = useMemo(
    () => buildDailyProblemQuestion(payload, settings, sanmaRule),
    [payload, settings, sanmaRule],
  );
  const question = built.isOk() ? built.value : undefined;

  const [attempt, setAttempt] = useState<DailyProblemAttempt | undefined>(
    undefined,
  );

  const isAnswered = attempt !== undefined;

  // 回答する項目は和了形の点数計算の設定に揃える。解答前の切り替え（ヘッダーの
  // AnswerSettings）はその問題から効き、答え合わせ中は判定したときの答え方を保つ
  const mode = useQuestionAnswerMode(
    useSavedAnswerMode(useAgariScoreSettingsStore),
    isAnswered,
  );

  const send = useCallback(
    async (answer: DailyAnswerPending): Promise<DailyAnswerSaveResult> => {
      const response = await sendDailyProblemAnswer(
        userId,
        { day, tableFormat },
        answer,
      );
      if ("value" in response) return "saved";
      if (response.error === "staleDay") return "staleDay";
      if (response.error === "invalidDetail") return "invalidDetail";
      if (
        response.error === "deleted" ||
        response.error === "banned" ||
        response.error === "unauthorized"
      )
        return "blocked";
      // unsupportedDetail（切り替え中の古いサーバー）は、同じ内容を後で送り直せる
      return "failed";
    },
    [userId, day, tableFormat],
  );
  // 点数の入力方式。回答フォームが読むのと同じ表示設定で、詳細に解答時の値を残す
  const scoreInput = useScoreInput();
  const storedKoTsumoInput = useKoTsumoInput();
  // サーバーへ送る詳細は、解答した瞬間の解答と端末の条件から 1 回だけ組み立てる
  // （再送でも作り直さない。理由は useAnswerRecord の TSDoc）
  const detailOf = useCallback(
    (answer: UserAnswer | undefined) =>
      buildDailyAnswerDetail({
        answer,
        mode,
        ruleSettings: settings,
        // 三麻の問題だけが持つ。四麻の詳細に付けるとサーバーが形の違いとして断る
        sanmaRule: question?.sanma?.rule,
        build: APP_VERSION,
        scoreInput,
        storedKoTsumoInput,
      }),
    [mode, settings, question, scoreInput, storedKoTsumoInput],
  );
  const { ready, status, record, retry } = useAnswerRecord({
    day,
    tableFormat,
    userId,
    storage: AsyncStorage,
    send,
    answered: initialAnswer !== undefined,
  });

  const handleSubmit = useCallback(
    (answer: UserAnswer) => {
      if (question === undefined) return;
      scrollToTop();
      const result = judgeDailyProblemAnswer(question, answer, settings, mode);
      hapticJudgement(result.isCorrect ? "correct" : "incorrect");
      setAttempt({ userAnswer: answer, result });
      record(result.isCorrect, detailOf(answer));
    },
    [question, settings, mode, record, detailOf, scrollToTop],
  );

  const handleReveal = useCallback(() => {
    scrollToTop();
    setAttempt({});
    record(false, detailOf(undefined));
  }, [record, detailOf, scrollToTop]);

  // 記録できなかった知らせ。画面に出す文と読ませる文を同じ 1 つの呼び出しから取る
  const saveProblemNotice = isDailyAnswerSaveProblem(status)
    ? t(
        `save.${status}`,
      ) /* save.failed / save.staleDay / save.anonymous / save.blocked / save.invalidDetail */
    : undefined;
  const saveProblemLiveRegion = useLiveRegion(saveProblemNotice);

  if (question === undefined) {
    return <Text style={styles.notice}>{t("board.unsupported")}</Text>;
  }

  const resultDisplay = attempt && (
    <ResultDisplay
      question={question}
      userAnswer={attempt.userAnswer}
      result={attempt.result}
      {...mode}
      // 間違えやすい形に当たる問題だけ、答え合わせの一覧の末尾に閉じた入口を
      // 添える（和了形の点数計算と同じ）
      notes={<AgariTehaiPatternNotes question={question} placement="divided" />}
    />
  );

  return (
    <>
      {!isAnswered && (
        // ボタンはヘッダーへ登録され、シートだけがここに残る。大きさ 0 の絶対配置で
        // 本文の gap に入れない（`Screen` の `titleAction` の置き場と同じ）
        <View style={styles.answerSettingsHost} collapsable={false}>
          <AnswerSettings
            useSettingsStore={useAgariScoreSettingsStore}
            isLocked={false}
          />
        </View>
      )}
      {isDailyAnswerSaveProblem(status) && (
        <SessionColumn gap={0}>
          <View {...saveProblemLiveRegion} style={styles.result}>
            <Text style={styles.notice}>{saveProblemNotice}</Text>
            {status === "failed" && (
              <TextLink
                onPress={() => void retry()}
                testID="daily-problem-retry"
              >
                {t("save.retry")}
              </TextLink>
            )}
            {status === "staleDay" && (
              <TextLink
                onPress={() => void onReload()}
                testID="daily-problem-reload"
              >
                {t("board.reload")}
              </TextLink>
            )}
          </View>
        </SessionColumn>
      )}
      {/* 盤面が本文の先頭にあるときだけ手牌の帯をヘッダーの直下へ詰める（和了形の
          点数計算と同じ）。記録できなかった案内が上にあるときは詰めない — 詰めると
          案内に食い込む */}
      <BoardBleedProvider flushTop={!isDailyAnswerSaveProblem(status)}>
        <SessionPanes
          gap={24}
          question={<QuestionDisplay question={question} />}
        >
          {isAnswered ? (
            <View style={styles.result}>
              <TehaiMentsuBreakdown tehai={question.tehai} context={question} />
              {question.sanma === undefined ? (
                <YakuPracticeContext.Provider
                  value={{
                    origin: question,
                    mode,
                  }}
                >
                  {resultDisplay}
                </YakuPracticeContext.Provider>
              ) : (
                resultDisplay
              )}
            </View>
          ) : !ready ? (
            <LoadingIndicator />
          ) : (
            <View style={styles.answering}>
              <QuestionPrompt>{tScore("board.questionPrompt")}</QuestionPrompt>
              <ScorePracticeAnswerForm
                key={answerModeKey(mode)}
                onSubmit={handleSubmit}
                isTsumo={question.isTsumo}
                isOya={isOya(question.jikaze)}
                {...mode}
                // 三麻の問題は、選択肢（切り上げ満貫・ダブル役満）を問題のルールで決める
                rules={questionAnswerRules(question)}
                autoSubmit
                submitInFooter
              />
            </View>
          )}
        </SessionPanes>
      </BoardBleedProvider>

      {/* 盤面に続く本文は、手牌と解答欄を横に並べたときも本文の列に収める */}
      {isAnswered ? (
        <SessionColumn gap={32}>
          <View style={styles.more} testID="daily-problem-more">
            <SectionTitle>{t("more.title")}</SectionTitle>
            <PracticalPracticeCard
              menu="agari-score"
              tableFormat={modeFormat}
              onOpen={openFromModal}
            />
          </View>
          <View style={styles.home}>
            <TextLink onPress={onClose} testID="daily-problem-home">
              {t("more.home")}
            </TextLink>
          </View>
        </SessionColumn>
      ) : (
        ready && (
          <SessionColumn gap={32}>
            <View style={styles.home}>
              <TextLink onPress={handleReveal} testID="daily-problem-reveal">
                {tTraining("revealButton")}
              </TextLink>
            </View>
          </SessionColumn>
        )
      )}
    </>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    content: {
      gap: 32,
    },
    answerSettingsHost: {
      position: "absolute",
      width: 0,
      height: 0,
    },
    result: {
      gap: 16,
    },
    answering: {
      gap: 16,
    },
    more: {
      gap: 16,
    },
    home: {
      alignItems: "center",
    },
    notice: {
      fontSize: 15,
      lineHeight: 24,
      color: colors.surface500,
    },
  }),
);
