import { DailyProblemBoardSkeleton } from "../_components/daily-problem-board-skeleton";

/**
 * 三麻の本日の問題の読み込み中スケルトン
 *
 * 見出しだけが四麻と違う（{@link DailyProblemBoardSkeleton}）。
 */
export default function Loading() {
  return <DailyProblemBoardSkeleton tableFormat="sanma" />;
}
