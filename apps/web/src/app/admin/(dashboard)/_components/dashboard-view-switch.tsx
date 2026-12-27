"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";

import {
  DASHBOARD_VIEWS,
  DEFAULT_DASHBOARD_VIEW,
  type DashboardView,
} from "@/app/admin/_lib/dashboard/view";

/**
 * ダッシュボードの「期間別」と「サマリー」を切り替える
 * ダッシュボード表示切り替え
 *
 * 期間（`from` / `to`）と選んだ KPI（`kpi`）は URL に残るので、戻ると同じものが出る。
 * どちらの表示もサーバーで数えるため `shallow: false` にする。
 */
export function DashboardViewSwitch({
  labels,
}: {
  readonly labels: Readonly<Record<DashboardView, string>> & {
    /** 切り替え全体の名前（スクリーンリーダー向け） */
    readonly group: string;
  };
}) {
  const [view, setView] = useQueryState(
    "view",
    parseAsStringLiteral(DASHBOARD_VIEWS)
      .withDefault(DEFAULT_DASHBOARD_VIEW)
      .withOptions({ shallow: false }),
  );

  return (
    <div
      role="group"
      aria-label={labels.group}
      className="inline-flex rounded-lg border border-surface-300 bg-white p-0.5"
    >
      {DASHBOARD_VIEWS.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === view}
          onClick={() => setView(option)}
          className={`h-9 rounded-md px-5 text-sm font-medium transition-colors ${
            option === view
              ? "bg-primary-600 text-white"
              : "text-surface-500 hover:bg-surface-100 hover:text-surface-900"
          }`}
        >
          {labels[option]}
        </button>
      ))}
    </div>
  );
}
