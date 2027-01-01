import { MOBILE_APP_PLATFORMS } from "@mahjong-scoring/features/app-version/mobile-api";

/**
 * 保存した問題の由来（どの入口から届いたか）
 *
 * web の入口は `web`、アプリの入口は要求の `X-App-Platform`（`ios` / `android`）。
 * 表 `practice_problems` の CHECK もこの定数から組み立てる。
 */
export const PRACTICE_PROBLEM_SOURCES = [
  "web",
  ...MOBILE_APP_PLATFORMS,
] as const;

/**
 * 保存した問題の由来
 * 問題保存由来
 */
export type PracticeProblemSource = (typeof PRACTICE_PROBLEM_SOURCES)[number];

/**
 * 保存した問題の行の由来（`practice_problems.source` に入る値）
 *
 * 利用者の要求が届く入口（{@link PRACTICE_PROBLEM_SOURCES}）に、管理画面で盤面を
 * 手で作った `admin`（`lib/curated-problems/`）を足したもの。`admin` を入口の定数に
 * 足さないのは、解答・報告の表も入口の定数で CHECK を組んでいて、管理画面からは
 * 解答も報告も届かないため。
 *
 * 同じ盤面が先に練習から保存されていれば、管理画面で作ってもその行の由来は変わらない
 * （最初に保存した入口を残す）。管理画面で作った問題の一覧は `curated_problems` が持つ。
 */
export const PRACTICE_PROBLEM_ROW_SOURCES = [
  ...PRACTICE_PROBLEM_SOURCES,
  "admin",
] as const;

/**
 * 保存した問題の行の由来
 * 問題保存行由来
 */
export type PracticeProblemRowSource =
  (typeof PRACTICE_PROBLEM_ROW_SOURCES)[number];
