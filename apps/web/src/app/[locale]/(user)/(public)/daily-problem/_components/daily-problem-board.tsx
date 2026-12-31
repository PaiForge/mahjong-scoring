"use client";

import { type ReactNode, useCallback, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import {
  useAnswerRecord,
  type DailyAnswerPending,
  type DailyAnswerStorage,
  type DailyAnswerSaveResult,
} from "@mahjong-scoring/features/daily-problem/use-answer-record";
import { isDailyAnswerSaveProblem } from "@mahjong-scoring/features/daily-problem/save-status";
import {
  agariArchiveRequest,
  DEFAULT_SANMA_RULE_ID,
  isOya,
  tableFormatOfPayload,
} from "@mahjong-scoring/core";
import type {
  AgariProblemPayload,
  JudgementResult,
  RuleSettings,
  UserAnswer,
} from "@mahjong-scoring/core";
import { buildDailyAnswerDetail } from "@mahjong-scoring/features/daily-problem/build-answer-detail";
import type { DailyProblemAnswerState } from "@mahjong-scoring/features/daily-problem/mobile-api";
import {
  buildDailyProblemQuestion,
  judgeDailyProblemAnswer,
} from "@mahjong-scoring/features/daily-problem/question";

import type { NavTarget } from "@/app/[locale]/(user)/_components/_lib/locale-links";
import {
  JapaneseOnlyMark,
  LocaleNavLink,
} from "@/app/[locale]/(user)/_components/locale-nav-link";
import { SectionTitle } from "@/app/[locale]/(user)/_components/section-title";
import { TEXT_LINK_CLASSES } from "@/app/_components/_lib/link-classes";
import { APP_BUILD_ID } from "@/app/_lib/app-version";
import {
  useKoTsumoInput,
  useScoreInput,
} from "@/app/_hooks/use-display-settings-store";
import { useHydrated } from "@/app/_hooks/use-hydrated";
import { useIsClient } from "@/app/_hooks/use-is-client";
import { useRuleSettingsStore } from "@/app/_hooks/use-rule-settings-store";
import { useTableModeStore } from "@/app/_hooks/use-table-mode";
import {
  PracticeFooterAction,
  PracticeFooterActions,
} from "@/app/[locale]/(user)/(public)/practice/_components/practice-footer-actions";
import { QuestionPrompt } from "@/app/[locale]/(user)/(public)/practice/_components/question-prompt";
import { TehaiMentsuBreakdown } from "@/app/[locale]/(user)/(public)/practice/_components/tehai-mentsu-breakdown";
import { AgariTehaiPatternNotes } from "@/app/[locale]/(user)/(public)/practice/_components/tehai-pattern-notes";
import { useScrollToElement } from "@/app/[locale]/(user)/(public)/practice/_hooks/use-scroll-to-element";
import {
  PRACTICE_SCROLL_ANCHOR_ID,
  scrollToPracticeAnchor,
} from "@/app/[locale]/(user)/(public)/practice/_lib/scroll-anchor";
import { QuestionDisplay } from "@/app/[locale]/(user)/(public)/practice/agari-score/_components/question-display";
import { ResultDisplay } from "@/app/[locale]/(user)/(public)/practice/agari-score/_components/result-display";
import { YakuPracticeContext } from "@mahjong-scoring/features/practice/use-yaku-practice";
import { ScorePracticeAnswerForm } from "@/app/[locale]/(user)/(public)/practice/agari-score/_components/score-practice-answer-form";
import { ScoreAnswerFormSkeleton } from "@/app/[locale]/(user)/(public)/practice/agari-score/_components/agari-score-board-skeleton";
import { useAgariScoreSettingsStore } from "@/app/[locale]/(user)/(public)/practice/agari-score/_hooks/use-agari-score-settings-store";
import { ProblemReportButton } from "@/app/[locale]/(user)/(public)/practice/_components/problem-report-button";
import { questionAnswerRules } from "@mahjong-scoring/features/practice/score/question-double-yakuman";
import { answerModeKey } from "@mahjong-scoring/features/practice/score/answer-mode";
import { useQuestionAnswerMode } from "@mahjong-scoring/features/practice/score/use-question-answer-mode";

import { recordDailyProblemAnswerAction } from "../_actions/record-daily-problem-answer";
import { useDailyProblemAnswerSettings } from "./daily-problem-answer-settings";

/**
 * 1 回の解答。「わからない」で正解を開示したときはどちらも undefined
 * 本日の問題解答
 */
interface DailyProblemAttempt {
  readonly userAnswer?: UserAnswer;
  readonly result?: JudgementResult;
}

interface DailyProblemBoardProps {
  readonly userId?: string;
  /**
   * 今日（JST）の問題の盤面。閲覧者のルール設定で問題に組み立てる。三麻の盤面なら
   * 三麻の本日の問題として扱う（採点・記録・報告が三麻になる）
   */
  readonly payload: AgariProblemPayload;
  /** 問題の日付（JST の `YYYY-MM-DD`）。記録の Action へそのまま送る */
  readonly day: string;
  /** ログイン済みで、今日すでに解答していればその記録（最初の解答） */
  readonly initialAnswer?: DailyProblemAnswerState;
  /**
   * 答え合わせのあとの「もっと解く」に置く和了形の点数計算のカード
   * （`AgariScorePracticeBanner`）。サーバーコンポーネントなのでページが組んで渡す
   */
  readonly practiceCard: ReactNode;
  /** 「ホームへ戻る」の張る先（`resolveNavTargetFor("/", locale)`） */
  readonly homeTarget: NavTarget;
}

/**
 * 本日の問題の盤面
 * 本日の問題盤面
 *
 * 全員に同じ和了形の点数計算 1 問を、体験ページの盤面（`TryBoard`）と同じ部品で
 * 解かせる（盤面 → 出題文 → 回答フォーム、答え合わせでは面子分解 → 結果表 →
 * 当たる問題だけ手牌パターンの注意書き）。
 *
 * @design 回数制限を通さず、保存 API にも送らず、盤面はローカルの state で持つ
 * 出題の許可（`beginPracticeQuestion` / `usePracticeQuota`）を取らず、出した問題を
 * 練習の問題の保存 API（`practice-problems`）にも送らない。全員に同じ 1 問なので、
 * 何度開いても無料枠の抜け道にならない。和了形の点数計算の単一ストア
 * （`useAgariScoreStore`）も使わない — 共有すると無限訓練の成績・出題中の問題と
 * 混ざるため。解答の状態はこの部品の `useState` だけに置く。
 *
 * @design 解答済みでも同じ盤面をもう一度解ける。記録は変わらない
 * 見直しを禁じる理由が無いので、解答済み（`initialAnswer`）でも盤面はそのまま出す。
 * 日付・解答済み・記録済みの案内は盤面に足さない — 和了形の点数計算（実践練習）と
 * 同じ並びに保つため。知らせるのは記録できなかったときだけ（`isDailyAnswerSaveProblem`）。記録の Action は、この盤面を
 * 開いてから最初の回答または「わからない」で記録する（「わからない」は不正解）。
 * サーバーは最初の解答だけを残し、日付をまたいで届いた解答（前日に開いたまま
 * 今日解いたもの）は記録せず捨てる — 前日の問題を今日の解答として残さない。
 * 記録に失敗しても答え合わせは止めず、最初の正誤を端末に預けて再送を案内する。
 *
 * 問題は閲覧者のルール設定（`/preferences`。端末ローカル）で組み立て、採点も同じ
 * 設定で行う（`buildDailyProblemQuestion` / `judgeDailyProblemAnswer`）。回答する
 * 項目（役・翻数と符・5翻以上の翻数・満貫以上の符）は和了形の点数計算の設定
 * （`useAgariScoreSettingsStore`）に揃え、回答欄・採点・結果表に同じ値を渡す。出題する
 * 盤面はどの設定でも正解が変わらないものに絞ってある。組み立てに失敗したら
 * （保存形式と現行のルールの食い違い等）「出題できない」とだけ出す。
 *
 * @design 三麻かどうかは盤面から決め、端末のモードは見ない
 * 三麻の盤面は閲覧者の三麻のルール（天鳳 / 雀魂。設定の「三麻のルール」に保存した値）で
 * 組み立てる。四麻に切り替えている人・未ログインの人が開いても三麻の問題のまま。
 * 答え合わせの中の関連する練習（役・符の 3 問練習）は四麻の保存問題から引くので、
 * 三麻では入口を出さない（和了形の点数計算と同じ）。
 *
 * @design 回答する項目は解答前だけ見出しの右から切り替えられる
 * 和了形の点数計算の play と同じ `AnswerSettingsButton` を見出しの右に置き、同じ
 * 設定ストアへ書く（設定画面へ行って戻らずに済む）。見出しはページが描き、出すか
 * どうかだけを盤面が知らせる（`DailyProblemAnswerSettingsProvider`）。切り替えはその問題から効き、
 * 回答欄は `answerModeKey` を key にして作り直す（入力はやり直し）。記録されるのは
 * 最初の解答とそのときの答え方なので、解答前の切り替えは設定画面で変えてから
 * 開くのと同じで、記録の抜け道にならない。練習と違って答え合わせ中はボタンを
 * 出さない — 次の問題が無く、切り替えても効くのは次の練習からで、この画面には
 * 何も起きないため。表示中の答え合わせは `useQuestionAnswerMode` で判定したときの
 * 答え方のまま描く（別のタブで設定を変えても、問われていなかった欄が不正解に
 * 見えない）。
 *
 * 回答フォームはハイドレーション後に出す（それまで同じ形のスケルトン）。体験
 * ページと同じく、フォームの選択肢が端末ローカルのルール設定で変わり、サーバーの
 * HTML と初回のクライアント描画がずれうるため。
 *
 * 答え合わせのあとは「もっと解く」の節に、練習一覧と同じ和了形の点数計算のカード
 * （手牌のプレビュー・説明・今日の残り回数。料金のリンクは使い切ったときだけ）と、
 * ホームへ戻るリンクを置く。文字のリンクだけでは続けて練習できることが伝わりにくい
 * ので、練習の中身が見えるカードにする。
 */
export function DailyProblemBoard({
  payload,
  userId,
  day,
  initialAnswer,
  practiceCard,
  homeTarget,
}: DailyProblemBoardProps) {
  const t = useTranslations("dailyProblem");
  const tScore = useTranslations("agariScore");
  const tTraining = useTranslations("training");
  const tNav = useTranslations("nav");
  const isClient = useIsClient();
  const router = useRouter();
  // ストアの状態は RuleSettings の全項目を持つ（setter を足した形）。参照は値が
  // 変わったときだけ変わるので、そのまま組み立ての依存にする
  const settings: RuleSettings = useRuleSettingsStore();
  const tableFormat = tableFormatOfPayload(payload);
  const sanmaRule = useHydrated(
    useTableModeStore((s) => s.sanmaRule),
    DEFAULT_SANMA_RULE_ID,
  );
  const [attempt, setAttempt] = useState<DailyProblemAttempt | undefined>(
    undefined,
  );

  const isAnswered = attempt !== undefined;

  // 回答する項目は和了形の点数計算（実践練習）の設定に揃える。回答欄はハイドレーション
  // 後に出すので、保存された設定を読んでから組まれる。答え合わせ中は判定したときの
  // 答え方を保つ（コンポーネントの TSDoc）
  const savedRequireYaku = useAgariScoreSettingsStore((s) => s.requireYaku);
  const savedRequireHanFu = useAgariScoreSettingsStore((s) => s.requireHanFu);
  const savedExactHan = useAgariScoreSettingsStore((s) => s.exactHan);
  const savedRequireFuForMangan = useAgariScoreSettingsStore(
    (s) => s.requireFuForMangan,
  );
  const answerMode = useQuestionAnswerMode(
    {
      requireYaku: savedRequireYaku,
      requireHanFu: savedRequireHanFu,
      exactHan: savedExactHan,
      requireFuForMangan: savedRequireFuForMangan,
    },
    isAnswered,
  );
  const { requireYaku, requireHanFu, exactHan, requireFuForMangan } =
    answerMode;

  // 点数の入力方式。回答フォームが読むのと同じ表示設定で、詳細に解答時の値を残す
  const scoreInput = useScoreInput();
  const storedKoTsumoInput = useKoTsumoInput();

  const built = useMemo(
    () => buildDailyProblemQuestion(payload, settings, sanmaRule),
    [payload, settings, sanmaRule],
  );

  // 練習の play 画面・体験ページと同じく、開いた直後に盤面を画面最上部へ出す
  useScrollToElement(PRACTICE_SCROLL_ANCHOR_ID);

  const send = useCallback(
    async ({
      isCorrect,
      detail,
    }: DailyAnswerPending): Promise<DailyAnswerSaveResult> => {
      if (userId === undefined) return "anonymous";
      const response = await recordDailyProblemAnswerAction({
        day,
        tableFormat,
        isCorrect,
        userId,
        detail,
      });
      if ("error" in response) {
        if (response.error === "staleDay") return "staleDay";
        if (response.error === "invalidDetail") return "invalidDetail";
        // unsupportedDetail（切り替え中の古いサーバー）は、同じ内容を後で送り直せる
        return response.error === "banned" ? "blocked" : "failed";
      }
      return "skipped" in response ? "anonymous" : "saved";
    },
    [day, tableFormat, userId],
  );
  const { ready, status, record, retry } = useAnswerRecord({
    day,
    tableFormat,
    userId,
    storage: answerStorage,
    send,
    answered: initialAnswer !== undefined,
  });

  const question = built.isOk() ? built.value : undefined;

  // 見出しの右の切り替えは、出題できていて答え合わせの前だけ出す
  useDailyProblemAnswerSettings(question !== undefined && !isAnswered);

  // サーバーへ送る詳細は、解答した瞬間の解答と端末の条件から 1 回だけ組み立てる
  // （再送でも作り直さない。理由は useAnswerRecord の TSDoc）
  const detailOf = useCallback(
    (answer: UserAnswer | undefined) =>
      buildDailyAnswerDetail({
        answer,
        mode: { requireYaku, requireHanFu, exactHan, requireFuForMangan },
        ruleSettings: settings,
        // 三麻の問題だけが持つ。四麻の詳細に付けるとサーバーが形の違いとして断る
        sanmaRule: question?.sanma?.rule,
        build: APP_BUILD_ID,
        scoreInput,
        storedKoTsumoInput,
      }),
    [
      settings,
      question,
      requireYaku,
      requireHanFu,
      exactHan,
      requireFuForMangan,
      scoreInput,
      storedKoTsumoInput,
    ],
  );

  // 回答・開示のボタンは縦に長い盤面の下端にあるため、表示が切り替わる
  // 操作のたびに盤面の先頭へ戻す（和了形の点数計算・体験ページと同じ）
  const handleSubmit = useCallback(
    (answer: UserAnswer) => {
      if (question === undefined) return;
      scrollToPracticeAnchor();
      const result = judgeDailyProblemAnswer(question, answer, settings, {
        requireYaku,
        requireHanFu,
        exactHan,
        requireFuForMangan,
      });
      setAttempt({ userAnswer: answer, result });
      record(result.isCorrect, detailOf(answer));
    },
    [
      question,
      settings,
      record,
      detailOf,
      requireYaku,
      requireHanFu,
      exactHan,
      requireFuForMangan,
    ],
  );

  const handleReveal = useCallback(() => {
    scrollToPracticeAnchor();
    setAttempt({});
    record(false, detailOf(undefined));
  }, [record, detailOf]);

  if (question === undefined) {
    return (
      <p className="text-sm leading-relaxed text-surface-500">
        {t("board.unsupported")}
      </p>
    );
  }

  const resultDisplay = attempt && (
    <ResultDisplay
      question={question}
      userAnswer={attempt.userAnswer}
      result={attempt.result}
      requireYaku={requireYaku}
      requireHanFu={requireHanFu}
      exactHan={exactHan}
      requireFuForMangan={requireFuForMangan}
      // 間違えやすい形に当たる問題だけ、答え合わせの面の末尾に閉じた入口を
      // 添える（和了形の点数計算と同じ）
      notes={<AgariTehaiPatternNotes question={question} flush />}
    />
  );

  return (
    <>
      <div className="space-y-4 sm:space-y-6 md:space-y-8">
        {userId === undefined && (
          <p className="text-sm text-surface-500">{t("board.anonymous")}</p>
        )}
        {isDailyAnswerSaveProblem(status) && (
          <div role="status" className="space-y-2 text-sm text-surface-500">
            <p>
              {
                t(
                  `save.${status}`,
                ) /* save.failed / save.staleDay / save.anonymous / save.blocked / save.invalidDetail */
              }
            </p>
            {status === "failed" && (
              <button
                type="button"
                className={TEXT_LINK_CLASSES}
                onClick={() => void retry()}
              >
                {t("save.retry")}
              </button>
            )}
            {status === "staleDay" && (
              <button
                type="button"
                className={TEXT_LINK_CLASSES}
                onClick={() => router.refresh()}
              >
                {t("board.reload")}
              </button>
            )}
          </div>
        )}
        {/* 盤面が本文の先頭にあるときは、実践練習と同じくモバイルでカードの上端に
            密着させる。上に案内（未ログイン・記録できなかった）があるときは上の
            余白を残す — 詰めると案内に食い込む */}
        <QuestionDisplay
          question={question}
          mobileFrame={
            userId === undefined || isDailyAnswerSaveProblem(status)
              ? "fullBleed"
              : "fullBleedFlushTop"
          }
        />

        {isAnswered ? (
          <div className="space-y-4">
            <TehaiMentsuBreakdown tehai={question.tehai} context={question} />
            {question.sanma === undefined ? (
              <YakuPracticeContext.Provider
                value={{
                  origin: question,
                  mode: answerMode,
                }}
              >
                {resultDisplay}
              </YakuPracticeContext.Provider>
            ) : (
              resultDisplay
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <QuestionPrompt>{tScore("board.questionPrompt")}</QuestionPrompt>
            {isClient && ready ? (
              <ScorePracticeAnswerForm
                key={answerModeKey(answerMode)}
                onSubmit={handleSubmit}
                isTsumo={question.isTsumo}
                isOya={isOya(question.jikaze)}
                requireYaku={requireYaku}
                requireHanFu={requireHanFu}
                exactHan={exactHan}
                requireFuForMangan={requireFuForMangan}
                // 三麻の問題は、選択肢（切り上げ満貫・ダブル役満）を問題のルールで決める
                rules={questionAnswerRules(question)}
                autoSubmit
              />
            ) : (
              // ハイドレーション前はサーバーの HTML（設定の既定）と揃える
              <ScoreAnswerFormSkeleton
                requireHanFu={isClient && requireHanFu}
              />
            )}
          </div>
        )}

        {!isAnswered && ready && (
          <PracticeFooterActions>
            <PracticeFooterAction onClick={handleReveal}>
              {tTraining("revealButton")}
            </PracticeFooterAction>
          </PracticeFooterActions>
        )}
      </div>

      {isAnswered && (
        <>
          <section className="mt-10 space-y-4">
            <SectionTitle>{t("more.title")}</SectionTitle>
            {practiceCard}
          </section>
          <div className="mt-10 text-center">
            <LocaleNavLink
              navTarget={homeTarget}
              linkKind="plain"
              className={`text-sm ${TEXT_LINK_CLASSES}`}
            >
              {t("more.home")}
              {homeTarget.crossLocale && (
                <JapaneseOnlyMark label={tNav("language.japaneseOnly")} />
              )}
            </LocaleNavLink>
          </div>
        </>
      )}
      {/* モバイル幅だけ、右下に浮く「問題を報告」のボタン（44px）の高さぶんを下に
          空け、盤面の最下部の操作・リンクがボタンの下に隠れないようにする */}
      <div aria-hidden className="h-11 md:hidden" />
      {isAnswered && (
        <ProblemReportButton
          problem={() => agariArchiveRequest(payload)}
          context="daily-problem"
          sanmaRule={question.sanma?.rule}
        />
      )}
    </>
  );
}

/** 本日の問題の預かり。ブラウザの保存先は操作時だけ読む。 */
const answerStorage: DailyAnswerStorage = {
  getAllKeys: () => Object.keys(localStorage),
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: (key) => localStorage.removeItem(key),
};
