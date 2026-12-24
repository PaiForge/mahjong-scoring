import { getTranslations } from "next-intl/server";
import { createSearchParamsCache } from "nuqs/server";

import { AdminPageTitle } from "@/app/admin/_components/admin-page-title";
import { DailyTrendChart } from "@/app/admin/_components/daily-trend-chart";
import { AdminDateRangePicker } from "@/app/admin/_components/admin-date-range-picker";
import { requireAdminPage } from "@/app/admin/_lib/auth";
import {
  getActiveUsers,
  getNewUsersPerDay,
  today,
} from "@/app/admin/_lib/dashboard";
import { resolveJstDateRange } from "@/app/admin/_lib/date-range";
import {
  dateRangeParsers,
  defaultStatsDateRange,
} from "@/app/admin/_lib/stats-search-params";

// nuqs のキャッシュはモジュールスコープで組み立てる必要があるため、
// 既定の期間もモジュール評価時の日付で決まる（プロセスが生きている間は固定）。
const DEFAULT_RANGE = defaultStatsDateRange(new Date());

const searchParamsCache = createSearchParamsCache(
  dateRangeParsers(DEFAULT_RANGE),
);

/** 節の見出し */
const SECTION_HEADING_CLASSES = "mb-4 text-lg font-semibold text-surface-900";

/** KPI カードの大きな数字 */
const KPI_VALUE_CLASSES =
  "text-5xl leading-[56px] font-semibold tracking-tight text-primary-900 tabular-nums";

/**
 * ダッシュボード
 *
 * @description
 * 期間（URL の `from` / `to`。JST の日付、既定は直近 28 日）を選んで、新規ユーザー数と
 * アクティブユーザー数を見るページ。
 *
 * - 新規ユーザー: `auth.users.created_at` が期間に入る人数と、その日次推移
 * - アクティブユーザー: 期間内に 1 日でも機能を使った人数、1 日あたりの平均、日次推移。
 *   「使った」の定義は `lib/activity-days/record.ts`、記録の無い日の扱いは
 *   `_lib/dashboard/active-user-stats.ts`
 *
 * @design アクティブユーザーの期間は、不正な値を既定の期間に落としてから数える
 * URL は手で書き換えられる。日付の列に不正な文字列を渡すと DB が弾いて 500 になる
 * （新規ユーザーの集計は文字列の比較だけなので落ちない）。画面に出す期間は今までどおり
 * URL の値のまま。
 *
 * @flow 期間を選ぶ → 上のカードで新規・アクティブの人数と 1 日あたりの平均を見る →
 * アクティブユーザーの日次推移で毎日の利用を見る → 新規ユーザーの日次推移を見る
 */
export default async function AdminDashboardPage({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage();

  const { from: startDate, to: endDate } =
    await searchParamsCache.parse(searchParams);
  const t = await getTranslations("admin");

  const activeRange = resolveJstDateRange(startDate, endDate, DEFAULT_RANGE);
  const [newUsers, activeUsers] = await Promise.all([
    getNewUsersPerDay(startDate, endDate),
    getActiveUsers(
      activeRange.startDate,
      activeRange.endDate,
      today(new Date()),
    ),
  ]);
  const period = `${startDate} ~ ${endDate}`;

  return (
    <>
      <AdminPageTitle className="mb-2">{t("dashboard")}</AdminPageTitle>
      <p className="mb-6 text-sm text-surface-600">
        {t("dashboardDescription")}
      </p>

      <div className="space-y-6">
        <AdminDateRangePicker startDate={startDate} endDate={endDate} />

        <div className="grid gap-6 sm:grid-cols-3">
          <section className="admin-kpi space-y-2">
            <p className="text-sm font-medium text-surface-600">
              {t("dashboardKpi.newUsersPeriodTotal")}
            </p>
            <p className={KPI_VALUE_CLASSES}>{newUsers.total}</p>
            <p className="text-xs text-surface-500">{period}</p>
          </section>
          <section className="admin-kpi space-y-2">
            <p className="text-sm font-medium text-surface-600">
              {t("dashboardKpi.activeUsersPeriodTotal")}
            </p>
            <p className={KPI_VALUE_CLASSES}>{activeUsers.total}</p>
            <p className="text-xs text-surface-500">{period}</p>
          </section>
          <section className="admin-kpi space-y-2">
            <p className="text-sm font-medium text-surface-600">
              {t("dashboardKpi.activeUsersDailyAverage")}
            </p>
            <p className={KPI_VALUE_CLASSES}>
              {activeUsers.averagePerDay === undefined
                ? "-"
                : activeUsers.averagePerDay.toLocaleString("ja-JP", {
                    maximumFractionDigits: 1,
                  })}
            </p>
            <p className="text-xs text-surface-500">{period}</p>
          </section>
        </div>

        <section className="admin-panel p-6">
          <h3 className={SECTION_HEADING_CLASSES}>
            {t("dashboardKpi.activeUsersDailyTrends")}
          </h3>
          <p className="mb-2 text-sm text-surface-600">
            {t("dashboardKpi.activeUsersDescription")}
          </p>
          <p className="mb-4 text-sm text-surface-600">
            {activeUsers.recordsSince === undefined
              ? t("dashboardKpi.activeUsersNoRecords")
              : t("dashboardKpi.activeUsersRecordsSince", {
                  date: activeUsers.recordsSince,
                })}
          </p>
          <DailyTrendChart
            data={activeUsers.daily}
            seriesLabel={t("dashboardKpi.activeUsers")}
            emptyMessage={t("dashboardKpi.noData")}
          />
        </section>

        <section className="admin-panel p-6">
          <h3 className={SECTION_HEADING_CLASSES}>
            {t("dashboardKpi.dailyTrends")}
          </h3>
          <DailyTrendChart
            data={newUsers.daily}
            seriesLabel={t("dashboardKpi.newUsers")}
            emptyMessage={t("dashboardKpi.noData")}
          />
        </section>
      </div>
    </>
  );
}
