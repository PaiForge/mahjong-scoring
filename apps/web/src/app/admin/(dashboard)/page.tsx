import { getTranslations } from "next-intl/server";
import {
  createSearchParamsCache,
  parseAsString,
  parseAsStringLiteral,
} from "nuqs/server";

import { AdminDateRangePicker } from "@/app/admin/_components/admin-date-range-picker";
import { requireAdminPage } from "@/app/admin/_lib/auth";
import { previousPeriod, today } from "@/app/admin/_lib/dashboard";
import {
  DASHBOARD_VIEWS,
  DEFAULT_DASHBOARD_VIEW,
} from "@/app/admin/_lib/dashboard/view";
import { resolveJstDateRange } from "@/app/admin/_lib/date-range";
import { defaultStatsDateRange } from "@/app/admin/_lib/stats-search-params";

import { DashboardByPeriod } from "./_components/dashboard-by-period";
import { DashboardSummary } from "./_components/dashboard-summary";
import { DashboardViewSwitch } from "./_components/dashboard-view-switch";

const searchParamsCache = createSearchParamsCache({
  view: parseAsStringLiteral(DASHBOARD_VIEWS).withDefault(
    DEFAULT_DASHBOARD_VIEW,
  ),
  from: parseAsString,
  to: parseAsString,
});

/**
 * ダッシュボード
 *
 * @description
 * 管理画面を開いて最初に出る、サービスが伸びているかを見るページ。上の切り替えで、
 * 同じ分類（アクティブユーザー・登録・Pro の購入）を 2 通りに見せる。
 *
 * - 期間別（最初に開く方）: 選んだ期間（URL の `from` / `to`。JST の日付、既定は直近
 *   28 日）の数と、直前の同じ長さの期間からの増減。選んだ KPI の日次推移と内訳
 * - サマリー: 今の時点の累計と、その内訳。期間を持たない
 *
 * 数え方は `_lib/dashboard/`（アクティブユーザーは `active-users.ts`、登録の内訳は
 * `signups.ts`、Pro の購入は `pro-buyers.ts`）。
 *
 * @design 期間のある数字と累計を同じ画面に混ぜない
 * 並べると、期間を変えても動かない数字がどれか分からない。
 *
 * @design 既定の期間は要求のたびに計算する
 * モジュールの評価時に決めると、日をまたいで動いているプロセスが古い「今日」を
 * 既定にする。期間の文字列は `resolveJstDateRange` が検証し、不正なら既定に落とす。
 *
 * @flow 期間を選ぶ（本日・昨日・過去 7 / 28 / 90 日、または日付）→ カードで増減を見る →
 * カードを押して、その KPI の日次推移と内訳を見る → 関連するページや、よく使っている人の
 * 詳細へ移る → 「サマリー」に切り替えて累計を見る（戻ると期間と KPI は元のまま）
 */
export default async function AdminDashboardPage({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage();

  const { view, from, to } = await searchParamsCache.parse(searchParams);
  const t = await getTranslations("admin");
  const now = new Date();
  const todayKey = today(now);
  const defaultRange = defaultStatsDateRange(now);
  const period = resolveJstDateRange(
    from ?? defaultRange.startDate,
    to ?? defaultRange.endDate,
    defaultRange,
  );
  const previous = previousPeriod(period);

  return (
    <>
      <p className="mb-6 text-sm text-surface-600">
        {t("dashboardDescription")}
      </p>

      <div className="space-y-6">
        <DashboardViewSwitch
          labels={{
            group: t("dashboardKpi.viewSwitch"),
            period: t("dashboardKpi.byPeriod"),
            summary: t("dashboardKpi.summary"),
          }}
        />

        {view === "summary" ? (
          <>
            <p className="text-sm text-surface-600">
              {t("dashboardKpi.summaryNote")}
            </p>
            <DashboardSummary now={now} />
          </>
        ) : (
          <>
            <div className="space-y-2">
              <AdminDateRangePicker
                startDate={period.startDate}
                endDate={period.endDate}
              />
              <p className="text-xs text-surface-500">
                {t("dashboardKpi.comparedWith", {
                  from: previous.startDate,
                  to: previous.endDate,
                })}
                {period.endDate >= todayKey &&
                  t("dashboardKpi.comparedWithToday")}
              </p>
            </div>
            <DashboardByPeriod
              period={period}
              previous={previous}
              todayKey={todayKey}
            />
          </>
        )}
      </div>
    </>
  );
}
