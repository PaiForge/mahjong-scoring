import { getTranslations } from "next-intl/server";

import type { JstDateRange } from "@/app/admin/_lib/date-range";
import type { DayRange } from "@/app/admin/_lib/dashboard";
import { getDashboardOverview } from "@/app/admin/_lib/dashboard/overview";
import type {
  BucketTotals,
  MetricSeries,
} from "@/app/admin/_lib/dashboard/kpi-math";

import { ActiveUsersEngagement } from "./active-users-engagement";
import { type CountBarRow, CountBarList } from "./count-bar-list";
import { KpiOverview } from "./kpi-overview";

/** 期間別の内訳を表示用の行にする */
function toRows<K extends string>(
  totals: readonly BucketTotals<K>[],
  labelOf: (bucket: K) => string,
): readonly CountBarRow[] {
  return totals.map(({ bucket, total, previousTotal }) => ({
    key: bucket,
    label: labelOf(bucket),
    count: total,
    previousCount: previousTotal,
  }));
}

/**
 * ダッシュボードの期間別の表示
 * 期間別ダッシュボード
 *
 * KPI ごとのカード（直前の期間からの増減付き）と、選んだ KPI の日次推移・内訳。
 *
 * @param period - 選んだ期間
 * @param previous - 直前の同じ長さの期間
 * @param todayKey - 今日（JST）
 */
export async function DashboardByPeriod({
  period,
  previous,
  todayKey,
}: {
  readonly period: JstDateRange;
  readonly previous: DayRange;
  readonly todayKey: string;
}) {
  const [t, tAdmin, { activeUsers, newUsers, newProBuyers }] =
    await Promise.all([
      getTranslations("admin.dashboardKpi"),
      getTranslations("admin"),
      getDashboardOverview(period, previous, todayKey),
    ]);

  const averageOf = ({ averagePerDay }: MetricSeries) =>
    averagePerDay === undefined
      ? undefined
      : t("averagePerDay", {
          average: averagePerDay.toLocaleString("ja-JP", {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
          }),
        });
  const periodQuery = new URLSearchParams({
    from: period.startDate,
    to: period.endDate,
  }).toString();
  const usersLink = { href: "/admin/users", label: tAdmin("users") };

  const breakdowns = [
    {
      key: "progress",
      title: t("breakdown.byProgress"),
      note: t("breakdown.byProgressNote"),
      rows: toRows(newUsers.byProgress, (bucket) =>
        // 例: admin.dashboardKpi.breakdown.progress.completed
        t(`breakdown.progress.${bucket}`),
      ).map((row) => ({ ...row, lowerIsBetter: row.key !== "completed" })),
    },
    {
      key: "platform",
      title: t("breakdown.byPlatform"),
      note: t("breakdown.byPlatformNote"),
      rows: toRows(newUsers.byPlatform, (bucket) =>
        // 例: admin.dashboardKpi.breakdown.platform.ios
        t(`breakdown.platform.${bucket}`),
      ),
    },
    {
      key: "method",
      title: t("breakdown.byMethod"),
      note: undefined,
      rows: toRows(newUsers.byMethod, (bucket) =>
        // 例: admin.dashboardKpi.breakdown.method.google
        t(`breakdown.method.${bucket}`),
      ),
    },
  ];

  return (
    <KpiOverview
      metrics={[
        {
          key: "activeUsers",
          label: t("activeUsers"),
          series: activeUsers.series,
          average: averageOf(activeUsers.series),
          chartTitle: t("activeUsersDaily"),
          chartNotes: [
            t("activeUsersDescription"),
            activeUsers.recordsSince === undefined
              ? t("activeUsersNoRecords")
              : t("activeUsersRecordsSince", {
                  date: activeUsers.recordsSince,
                }),
          ],
          links: [
            usersLink,
            {
              href: `/admin/lessons?${periodQuery}`,
              label: tAdmin("lessonStats.navLabel"),
            },
            {
              href: `/admin/challenges?${periodQuery}`,
              label: tAdmin("challengeStats.navLabel"),
            },
          ],
          detail: <ActiveUsersEngagement activeUsers={activeUsers} />,
        },
        {
          key: "newUsers",
          label: t("newUsers"),
          series: newUsers.series,
          average: averageOf(newUsers.series),
          chartTitle: t("newUsersDaily"),
          chartNotes: [],
          links: [usersLink],
          detail: (
            <div className="grid items-start gap-6 xl:grid-cols-2">
              {breakdowns.map((breakdown) => (
                <section
                  key={breakdown.key}
                  className="admin-panel p-6 first:xl:col-span-2"
                >
                  <h3 className="mb-4 text-lg font-semibold text-surface-900">
                    {breakdown.title}
                  </h3>
                  <CountBarList
                    rows={breakdown.rows}
                    noComparisonLabel={t("noComparison")}
                  />
                  {breakdown.note !== undefined && (
                    <p className="mt-4 text-xs text-surface-500">
                      {breakdown.note}
                    </p>
                  )}
                </section>
              ))}
            </div>
          ),
        },
        {
          key: "newProBuyers",
          label: t("newProBuyers"),
          series: newProBuyers,
          average: averageOf(newProBuyers),
          chartTitle: t("newProBuyersDaily"),
          chartNotes: [t("newProBuyersDescription")],
          links: [usersLink],
        },
      ]}
      labels={{
        thisPeriod: t("thisPeriod"),
        previousPeriod: t("previousPeriod"),
        noComparison: t("noComparison"),
        noData: t("noData"),
        relatedPages: t("relatedPages"),
      }}
    />
  );
}
