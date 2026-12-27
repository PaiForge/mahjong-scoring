/**
 * ダッシュボードの表示（URL の `view`）
 * ダッシュボード表示
 *
 * - `period` — 選んだ期間の数字と、直前の同じ長さの期間からの増減。最初に開く方
 * - `summary` — 今の時点の累計。期間を持たない
 */
export const DASHBOARD_VIEWS = ["period", "summary"] as const;

export type DashboardView = (typeof DASHBOARD_VIEWS)[number];

export const DEFAULT_DASHBOARD_VIEW: DashboardView = "period";
