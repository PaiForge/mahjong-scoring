import { getTranslations } from "next-intl/server";
import Link from "next/link";

import { TEXT_LINK_CLASSES } from "@/app/_components/_lib/link-classes";
import { formatAdminCount } from "@/app/admin/_lib/format-count";
import { TableEmptyRow } from "@/app/admin/_components/table-empty-row";
import { TableHead } from "@/app/admin/_components/table-head";
import type { ActiveUserOverview } from "@/app/admin/_lib/dashboard/active-users";
import { formatRatio } from "@/app/admin/_lib/dashboard/kpi-math";

import { CountBarList } from "./count-bar-list";

const TOP_USER_COLUMNS = ["user", "days", "expEarned", "lastDay"] as const;

const SUB_HEADING_CLASSES = "mb-3 text-sm font-semibold text-surface-900";

/**
 * アクティブユーザーの使い方（定着率・使った日数・入れ替わり・よく使っている人）
 * 利用頻度
 */
export async function ActiveUsersEngagement({
  activeUsers,
}: {
  readonly activeUsers: ActiveUserOverview;
}) {
  const t = await getTranslations("admin.dashboardKpi");
  const { stickiness, frequency, lifecycle, topUsers } = activeUsers;

  return (
    <section className="admin-panel space-y-6 p-6">
      <h3 className="text-lg font-semibold text-surface-900">
        {t("engagement.title")}
      </h3>

      <div>
        <h4 className="text-sm font-semibold text-surface-900">
          {t("engagement.stickiness")}
        </h4>
        <p className="mt-1 text-2xl font-semibold tracking-tight text-primary-900 tabular-nums">
          {stickiness === undefined ? "-" : formatRatio(stickiness)}
        </p>
        <p className="mt-1 text-xs text-surface-500">
          {t("engagement.stickinessNote")}
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="min-w-0">
          <h4 className={SUB_HEADING_CLASSES}>{t("engagement.frequency")}</h4>
          <CountBarList
            rows={frequency.map((row) => ({
              key: row.bucket,
              // 例: admin.dashboardKpi.engagement.frequencyBuckets.d2to3
              label: t(`engagement.frequencyBuckets.${row.bucket}`),
              count: row.total,
              previousCount: row.previousTotal,
            }))}
            noComparisonLabel={t("noComparison")}
          />
        </div>
        <div className="min-w-0">
          <h4 className={SUB_HEADING_CLASSES}>{t("engagement.lifecycle")}</h4>
          {lifecycle === undefined ? (
            <p className="text-sm text-surface-500">
              {t("engagement.lifecycleUnavailable")}
            </p>
          ) : (
            <>
              <CountBarList
                rows={(["new", "retained", "returned"] as const).map(
                  (kind) => ({
                    key: kind,
                    // 例: admin.dashboardKpi.engagement.lifecycleKinds.new
                    label: t(`engagement.lifecycleKinds.${kind}`),
                    count: lifecycle[kind],
                  }),
                )}
                noComparisonLabel={t("noComparison")}
              />
              {/* 上の 3 行は合計が期間内の人数になる。離脱はそこに入らないので分ける */}
              <p className="mt-3 flex justify-between border-t border-surface-200 pt-3 text-sm text-surface-600">
                <span>{t("engagement.lifecycleKinds.churned")}</span>
                <span className="font-medium tabular-nums">
                  {formatAdminCount(lifecycle.churned)}
                </span>
              </p>
              <p className="mt-3 text-xs text-surface-500">
                {t("engagement.lifecycleNote")}
              </p>
            </>
          )}
        </div>
      </div>

      <div>
        <h4 className={SUB_HEADING_CLASSES}>{t("engagement.topUsers")}</h4>
        <div className="admin-table">
          <table className="w-full text-left text-sm">
            <TableHead
              // 例: admin.dashboardKpi.engagement.table.days
              labels={TOP_USER_COLUMNS.map((key) =>
                t(`engagement.table.${key}`),
              )}
            />
            <tbody>
              {topUsers.length === 0 ? (
                <TableEmptyRow
                  columnCount={TOP_USER_COLUMNS.length}
                  label={t("noData")}
                />
              ) : (
                topUsers.map((user) => (
                  <tr key={user.userId} className="border-t border-surface-200">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Link
                        href={`/admin/users/${user.userId}`}
                        className={TEXT_LINK_CLASSES}
                      >
                        {user.username ?? t("engagement.noUsername")}
                      </Link>
                    </td>
                    <td className="px-4 py-3 tabular-nums">{user.days}</td>
                    <td className="px-4 py-3 tabular-nums">
                      {formatAdminCount(user.expEarned)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                      {user.lastDay}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
