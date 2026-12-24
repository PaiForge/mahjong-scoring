import { createContext } from "react";
import type { YakuPracticeStart } from "@mahjong-scoring/features/practice/use-yaku-practice";

/**
 * 練習の盤面を開く関数。受け皿（`YakuPracticeHost`）の外では null
 * 練習開始コンテキスト
 */
export const LaunchContext = createContext<
  ((start: YakuPracticeStart) => void) | null
>(null);
