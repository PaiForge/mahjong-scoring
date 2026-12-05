"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";

import { getChallengeAttempts } from "../_actions/get-challenge-attempts";
import {
  ATTEMPT_TABLE_DISPLAY_LIMIT,
  buildChartData,
  computeStatsComparison,
  toAttemptRows,
} from "@mahjong-scoring/features/my-record/stats";
import {
  getPeriodRange,
  getPreviousPeriodRange,
} from "@mahjong-scoring/features/my-record/period";
import type {
  ChallengeAttempt,
  ChartDataPoint,
  DatePeriod,
  AttemptRow,
} from "@mahjong-scoring/features/my-record/types";
import type { PracticeBoard } from "@mahjong-scoring/features/practice-menu-types";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";

interface UseDashboardDataOptions {
  /** サーバーサイドでプリフェッチした、記録を持つ土俵の一覧 */
  readonly initialBoards: readonly PracticeBoard[];
  /**
   * 初期選択の土俵。`initialAttempts` がどの土俵のデータかを表すため、
   * プリフェッチと同じ値を渡すこと（食い違うと初回描画だけ別の土俵のデータが出る）。
   */
  readonly initialBoard: PracticeBoard | undefined;
  /**
   * 初期選択の期間（`?period=` の指定、無ければ今週）。`initialAttempts` と
   * 同じ期間を渡すこと（{@link UseDashboardDataOptions.initialBoard} と同じ理由）
   */
  readonly initialPeriod: DatePeriod;
  /** サーバーサイドでプリフェッチした初期チャレンジデータ */
  readonly initialAttempts: {
    readonly current: readonly ChallengeAttempt[];
    readonly previous: readonly ChallengeAttempt[];
  };
  /**
   * チャートの軸と履歴の日時を整形する言語。日の区切り（どの日の記録か）は
   * 言語によらず JST で、書式だけが変わる
   */
  readonly locale: SupportedLocale;
}

/**
 * ダッシュボードのデータ取得・状態管理を行うカスタムフック
 * サーバーサイドプリフェッチした初期データを受け取り、初回の fetch を省略する。
 * ダッシュボードデータフック
 */
export function useDashboardData({
  initialBoards,
  initialBoard,
  initialPeriod,
  initialAttempts,
  locale,
}: UseDashboardDataOptions) {
  const [selectedBoard, setSelectedBoard] = useState<PracticeBoard | undefined>(
    initialBoard,
  );
  const [selectedPeriod, setSelectedPeriod] =
    useState<DatePeriod>(initialPeriod);
  const [availableBoards] = useState<PracticeBoard[] | undefined>([
    ...initialBoards,
  ]);
  const [currentAttempts, setCurrentAttempts] = useState<ChallengeAttempt[]>([
    ...initialAttempts.current,
  ]);
  const [previousAttempts, setPreviousAttempts] = useState<ChallengeAttempt[]>([
    ...initialAttempts.previous,
  ]);
  // 土俵・期間を切り替えた取得に失敗した。前の土俵の数字を出したままにせず、
  // 画面が「読み込めませんでした」を出す（空の記録と取り違えさせない）
  const [loadFailed, setLoadFailed] = useState(false);
  const [isPending, startTransition] = useTransition();

  // 初期データがプリフェッチ済みなので初回 fetch をスキップするためのフラグ
  const isInitialMount = useRef(true);

  const fetchAttempts = useCallback(() => {
    if (!selectedBoard) return;

    // 初回マウント時はサーバーサイドのプリフェッチデータを使用
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    // 現在期間と前期間で同じ「今」を基準にするため、ここで1回だけ解決する
    const now = new Date();
    const currentRange = getPeriodRange(selectedPeriod, now);
    const previousRange = getPreviousPeriodRange(selectedPeriod, now);

    startTransition(async () => {
      // Server Action が投げる（通信の失敗）のも、読めなかったのと同じ扱いにする。
      // transition の中で投げるとエラー境界に落ち、ページごと差し替わる
      const result = await getChallengeAttempts(
        selectedBoard,
        currentRange.start,
        currentRange.end,
        previousRange.start,
        previousRange.end,
      ).catch((): { readonly ok: false } => ({ ok: false }));
      if (!result.ok) {
        setLoadFailed(true);
        return;
      }
      setLoadFailed(false);
      setCurrentAttempts(result.value.current);
      setPreviousAttempts(result.value.previous);
    });
  }, [selectedBoard, selectedPeriod]);

  useEffect(() => {
    fetchAttempts();
  }, [fetchAttempts]);

  const {
    current: currentStats,
    bestChange,
    avgChange,
  } = useMemo(
    () => computeStatsComparison(currentAttempts, previousAttempts),
    [currentAttempts, previousAttempts],
  );

  const chartData: ChartDataPoint[] = useMemo(
    () => buildChartData(currentAttempts, previousAttempts, locale),
    [currentAttempts, previousAttempts, locale],
  );

  const tableRows: AttemptRow[] = useMemo(
    () => toAttemptRows(currentAttempts, ATTEMPT_TABLE_DISPLAY_LIMIT, locale),
    [currentAttempts, locale],
  );

  const hasMoreResults = currentAttempts.length > ATTEMPT_TABLE_DISPLAY_LIMIT;

  return {
    selectedBoard,
    setSelectedBoard,
    selectedPeriod,
    setSelectedPeriod,
    isLoading: isPending,
    loadFailed,
    availableBoards,
    currentStats,
    bestScoreComparison: bestChange,
    avgScoreComparison: avgChange,
    chartData,
    tableRows,
    hasMoreResults,
  };
}
