import { createContext } from "react";
import type { YakuPracticeLaunch } from "@mahjong-scoring/features/practice/use-yaku-practice";

/**
 * 練習の盤面（使い切っていれば無料枠切れの案内）を開く関数。受け皿（`YakuPracticeHost`）の外では null
 * 練習開始コンテキスト
 */
export const LaunchContext = createContext<
  ((value: YakuPracticeLaunch) => void) | null
>(null);
