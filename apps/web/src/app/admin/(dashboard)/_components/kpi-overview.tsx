"use client";

import Link from "next/link";
import { parseAsString, useQueryState } from "nuqs";
import type { ReactNode } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { TEXT_LINK_CLASSES } from "@/app/_components/_lib/link-classes";
import {
  CHART_AXIS_TICK,
  CHART_GRID_DASH,
  CHART_GRID_STROKE,
  CHART_MARGIN,
  CHART_PRIMARY_ACTIVE_DOT,
  CHART_PRIMARY_STROKE,
  CHART_TOOLTIP_CONTENT_STYLE,
} from "@/app/_lib/chart-theme";
import { formatAdminCount } from "@/app/admin/_lib/format-count";
import type { DailyCount } from "@/app/admin/_lib/dashboard/aggregate-by-day";
import type { MetricSeries } from "@/app/admin/_lib/dashboard/kpi-math";

import { DeltaBadge } from "./delta-badge";

/** カード 1 枚と、選んだときに下へ出すもの */
export interface KpiMetric {
  /** URL の `kpi` の値 */
  readonly key: string;
  readonly label: string;
  readonly series: MetricSeries;
  /** 1 日あたりの平均の表示（例: `3.2 / 日`）。数える日が無ければ undefined */
  readonly average: string | undefined;
  readonly chartTitle: string;
  /** 何を数えているか。グラフの下に出す */
  readonly chartNotes: readonly string[];
  /** 数えたものを見る・扱う管理ページ */
  readonly links: readonly { readonly href: string; readonly label: string }[];
  /** この指標の内訳（サーバーで描いて渡す） */
  readonly detail?: ReactNode;
}

interface KpiOverviewProps {
  readonly metrics: readonly KpiMetric[];
  readonly labels: {
    readonly thisPeriod: string;
    readonly previousPeriod: string;
    readonly noComparison: string;
    readonly noData: string;
    readonly relatedPages: string;
  };
}

const PREVIOUS_STROKE = "var(--color-surface-400)";

const SPARK_WIDTH = 100;
const SPARK_HEIGHT = 28;

/** YYYY-MM-DD を MM/DD 表示に整形する */
function shortDate(date: string): string {
  const [, month, day] = date.split("-");
  return `${month}/${day}`;
}

/** カードの下端に置く推移の略図。数字と増減が同じことを言うので読み上げない */
function Sparkline({ daily }: { readonly daily: readonly DailyCount[] }) {
  if (daily.length < 2) return <div style={{ height: SPARK_HEIGHT }} />;

  const largest = Math.max(...daily.map((d) => d.count), 1);
  const points = daily
    .map((d, i) => {
      const x = (i / (daily.length - 1)) * SPARK_WIDTH;
      // 線が切れないよう上下に 2px 空ける
      const y = SPARK_HEIGHT - 2 - (d.count / largest) * (SPARK_HEIGHT - 4);
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");

  return (
    <svg
      viewBox={`0 0 ${SPARK_WIDTH} ${SPARK_HEIGHT}`}
      preserveAspectRatio="none"
      width="100%"
      height={SPARK_HEIGHT}
      aria-hidden="true"
    >
      <polyline
        points={points}
        fill="none"
        stroke={CHART_PRIMARY_STROKE}
        strokeWidth={1.5}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** グラフの横軸 1 つ分（選んだ期間の N 日目と、直前の期間の N 日目） */
interface ChartPoint {
  readonly date: string;
  readonly current: number;
  readonly previous: number | undefined;
  readonly previousDate: string | undefined;
}

/**
 * KPI のカードと、選んだ KPI の推移・内訳
 * KPI 一覧
 *
 * カードがその下の全部を切り替える。選んだものは URL（`kpi`）に持ち、リンク先から
 * 戻っても残る。知らない値なら先頭のカードを選ぶ。
 *
 * @design グラフは 1 つの指標だけを描く
 * 指標どうしは桁が違う（登録は数人、利用は数十人）。同じ軸に重ねると小さい方が
 * 平らな線になる。代わりに、同じ指標の直前の期間を破線で重ねる。2 つの期間は
 * 同じ長さなので、N 日目どうしを合わせる。線は動かさずに描く — カードを切り替えると
 * 前の指標の形から変形していき、その間は実際と違う値に見える。
 */
export function KpiOverview({ metrics, labels }: KpiOverviewProps) {
  const [selectedKey, setSelectedKey] = useQueryState("kpi", parseAsString);
  const selected =
    metrics.find((metric) => metric.key === selectedKey) ?? metrics[0];
  if (!selected) return null;

  const data: ChartPoint[] = selected.series.daily.map((d, i) => {
    const before = selected.series.previousDaily[i];
    return {
      date: d.date,
      current: d.count,
      previous: before?.count,
      previousDate: before?.date,
    };
  });

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        {metrics.map((metric) => (
          <button
            key={metric.key}
            type="button"
            aria-pressed={metric.key === selected.key}
            onClick={() => setSelectedKey(metric.key)}
            className={`flex min-w-0 flex-col rounded-xl border p-5 text-left transition-colors ${
              metric.key === selected.key
                ? "border-primary-600 bg-white ring-1 ring-primary-600"
                : "border-surface-200 bg-white hover:bg-surface-50"
            }`}
          >
            <span className="text-sm font-medium text-surface-600">
              {metric.label}
            </span>
            <span className="mt-1 text-3xl font-semibold tracking-tight text-primary-900 tabular-nums">
              {formatAdminCount(metric.series.total)}
            </span>
            <span className="mt-2 mb-3 flex w-full flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <DeltaBadge
                current={metric.series.total}
                previous={metric.series.previousTotal}
                noComparisonLabel={labels.noComparison}
              />
              {metric.average !== undefined && (
                <span className="text-xs text-surface-500 tabular-nums">
                  {metric.average}
                </span>
              )}
            </span>
            <span className="mt-auto block w-full">
              <Sparkline daily={metric.series.daily} />
            </span>
          </button>
        ))}
      </div>

      <section className="admin-panel p-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <h3 className="text-lg font-semibold text-surface-900">
            {selected.chartTitle}
          </h3>
          {selected.links.length > 0 && (
            <nav aria-label={labels.relatedPages}>
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {selected.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className={TEXT_LINK_CLASSES}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </div>
        {data.length === 0 ? (
          <div className="flex h-[280px] items-center justify-center text-sm text-surface-500">
            {labels.noData}
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={280} minHeight={240}>
            <LineChart data={data} margin={CHART_MARGIN}>
              <CartesianGrid
                vertical={false}
                strokeDasharray={CHART_GRID_DASH}
                stroke={CHART_GRID_STROKE}
              />
              <XAxis
                dataKey="date"
                tickFormatter={shortDate}
                minTickGap={24}
                tick={CHART_AXIS_TICK}
                stroke={CHART_GRID_STROKE}
              />
              <YAxis
                allowDecimals={false}
                tick={CHART_AXIS_TICK}
                stroke={CHART_GRID_STROKE}
              />
              <Tooltip
                contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
                // 直前の期間の点は見出しと別の日なので、その日付を名前に添える
                formatter={(value, name, item) => {
                  const point: ChartPoint | undefined = item.payload;
                  return item.dataKey === "previous" && point?.previousDate
                    ? [value, `${name} (${point.previousDate})`]
                    : [value, name];
                }}
              />
              {/* 凡例の文字は線の色を継ぐ。直前の期間の灰色は文字には薄い */}
              <Legend
                formatter={(value) => (
                  <span className="text-surface-700">{value}</span>
                )}
              />
              {/* 先に描いて、選んだ期間の線を上に重ねる。色が見分けられなくても
                  破線で区別が付く */}
              <Line
                type="monotone"
                dataKey="previous"
                isAnimationActive={false}
                name={labels.previousPeriod}
                legendType="plainline"
                stroke={PREVIOUS_STROKE}
                strokeWidth={1.5}
                strokeDasharray="6 4"
                dot={false}
                activeDot={{ fill: PREVIOUS_STROKE, r: 4 }}
              />
              <Line
                type="monotone"
                dataKey="current"
                isAnimationActive={false}
                name={labels.thisPeriod}
                legendType="plainline"
                stroke={CHART_PRIMARY_STROKE}
                strokeWidth={2}
                dot={false}
                activeDot={CHART_PRIMARY_ACTIVE_DOT}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
        {selected.chartNotes.map((note) => (
          <p key={note} className="mt-3 text-xs text-surface-500">
            {note}
          </p>
        ))}
      </section>

      {selected.detail}
    </div>
  );
}
