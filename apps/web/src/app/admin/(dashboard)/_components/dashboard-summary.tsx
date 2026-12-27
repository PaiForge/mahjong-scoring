import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { formatAdminCount } from "@/app/admin/_lib/format-count";
import { defaultStatsDateRange } from "@/app/admin/_lib/stats-search-params";
import {
  type BucketCount,
  getDashboardSummary,
} from "@/app/admin/_lib/dashboard/summary";

import { type CountBarRow, CountBarList } from "./count-bar-list";

function toRows<K extends string>(
  counts: readonly BucketCount<K>[],
  labelOf: (bucket: K) => string,
): readonly CountBarRow[] {
  return counts.map(({ bucket, count }) => ({
    key: bucket,
    label: labelOf(bucket),
    count,
  }));
}

/**
 * ダッシュボードのサマリーの表示（今の時点の累計と、その内訳）
 * ダッシュボードサマリー
 *
 * 期間別の表示と同じ分類を出す。内訳の多い登録ユーザーは 2 列分を取るので最後に置く。アクティブユーザーだけは累計で数えると
 * ほぼ全員になるので、期間別の既定と同じ直近 28 日で数える。
 *
 * @param now - 「今」として扱う時刻
 */
export async function DashboardSummary({ now }: { readonly now: Date }) {
  const [t, { recentlyActive, users, proBuyers }] = await Promise.all([
    getTranslations("admin.dashboardKpi"),
    getDashboardSummary(defaultStatsDateRange(now), now),
  ]);
  const noComparisonLabel = t("noComparison");

  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <SummaryPanel
        title={t("activeUsers")}
        value={recentlyActive}
        caption={t("summaryView.recentlyActive")}
      />
      <SummaryPanel
        title={t("summaryView.pro")}
        value={proBuyers.active}
        caption={t("summaryView.proActive")}
      >
        <p className="mt-3 text-sm text-surface-600">
          {t("summaryView.proEver", {
            count: formatAdminCount(proBuyers.ever),
          })}
        </p>
      </SummaryPanel>
      <SummaryPanel
        title={t("summaryView.users")}
        value={users.total}
        caption={t("summaryView.usersNote")}
        wide
      >
        <div className="mt-6 grid gap-x-10 gap-y-6 border-t border-surface-200 pt-6 xl:grid-cols-3">
          <Breakdown title={t("breakdown.byProgress")}>
            <CountBarList
              rows={toRows(users.byProgress, (bucket) =>
                // 例: admin.dashboardKpi.breakdown.progress.completed
                t(`breakdown.progress.${bucket}`),
              )}
              noComparisonLabel={noComparisonLabel}
            />
          </Breakdown>
          <Breakdown title={t("breakdown.byPlatform")}>
            <CountBarList
              rows={toRows(users.byPlatform, (bucket) =>
                // 例: admin.dashboardKpi.breakdown.platform.ios
                t(`breakdown.platform.${bucket}`),
              )}
              noComparisonLabel={noComparisonLabel}
            />
            <p className="mt-3 text-xs text-surface-500">
              {t("breakdown.byPlatformSummaryNote")}
            </p>
          </Breakdown>
          <Breakdown title={t("breakdown.byMethod")}>
            <CountBarList
              rows={toRows(users.byMethod, (bucket) =>
                // 例: admin.dashboardKpi.breakdown.method.google
                t(`breakdown.method.${bucket}`),
              )}
              noComparisonLabel={noComparisonLabel}
            />
          </Breakdown>
        </div>
      </SummaryPanel>
    </div>
  );
}

function SummaryPanel({
  title,
  value,
  caption,
  wide = false,
  children,
}: {
  readonly title: string;
  readonly value: number;
  /** 数字の後ろに続ける文言 */
  readonly caption: string;
  /** 内訳を横に並べるため 2 列分を取る */
  readonly wide?: boolean;
  readonly children?: ReactNode;
}) {
  return (
    <section className={`admin-panel p-6 ${wide ? "xl:col-span-2" : ""}`}>
      <h3 className="text-lg font-semibold text-surface-900">{title}</h3>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
        <span className="text-3xl font-semibold tracking-tight text-primary-900 tabular-nums">
          {formatAdminCount(value)}
        </span>
        <span className="text-sm text-surface-600">{caption}</span>
      </p>
      {children}
    </section>
  );
}

function Breakdown({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <h4 className="mb-3 text-sm font-semibold text-surface-900">{title}</h4>
      {children}
    </div>
  );
}
