"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatJstDayKeyMonthDay } from "@mahjong-scoring/features/jst";

import type { HeatmapLayout } from "../_lib/heatmap-utils";

const BAR_CHART_HEIGHT_PX = 140;
const BAR_CHART_MIN_HEIGHT_PX = 4;

interface HeatmapBarChartProps {
  readonly layout: HeatmapLayout;
  /** 日付キー（YYYY-MM-DD）→ EXP 量 */
  readonly daily: Readonly<Record<string, number>>;
  readonly selectedDate: string | undefined;
  readonly onCellClick: (dateStr: string) => void;
}

/**
 * モバイル向けの直近7日間 EXP バーチャート
 * ヒートマップバーチャート
 *
 * アプリのマイページと同じ形: 日ごとの数字は棒の上に出さず（見出しの合計と
 * 棒の読み上げが持つ）、日を選ぶと他の棒を淡くする。
 */
export function HeatmapBarChart({
  layout,
  daily,
  selectedDate,
  onCellClick,
}: HeatmapBarChartProps) {
  const t = useTranslations("mypage.heatmap");
  const locale = useLocale();

  const maxAmount = Math.max(0, ...layout.recentDays.map((d) => daily[d] ?? 0));

  return (
    <div
      className="flex items-end gap-2"
      style={{ height: `${BAR_CHART_HEIGHT_PX}px` }}
      role="group"
      aria-label={t("barChartAriaLabel")}
    >
      {layout.recentDays.map((dateStr) => {
        const amount = daily[dateStr] ?? 0;
        const ratio = maxAmount > 0 ? amount / maxAmount : 0;
        // 日付の行（text-xs = 16px）と gap（4px）を除いた高さが棒の面
        const barHeight =
          amount > 0
            ? Math.max(
                BAR_CHART_MIN_HEIGHT_PX,
                Math.round(ratio * (BAR_CHART_HEIGHT_PX - 20)),
              )
            : BAR_CHART_MIN_HEIGHT_PX;
        const isSelected = dateStr === selectedDate;
        const muted =
          amount === 0 || (selectedDate !== undefined && !isSelected);
        const dateLabel = formatJstDayKeyMonthDay(dateStr, locale);

        return (
          <div
            key={dateStr}
            className="flex flex-1 flex-col items-center gap-1"
          >
            <button
              type="button"
              aria-label={t("cellAriaLabel", { date: dateStr, amount })}
              aria-selected={isSelected}
              className={`w-full cursor-pointer rounded-t-md ${
                muted
                  ? "bg-surface-200 dark:bg-surface-100"
                  : "bg-primary-600 dark:bg-primary-500"
              }`}
              style={{ height: `${barHeight}px` }}
              onClick={() => onCellClick(dateStr)}
            />
            <span
              className={`text-xs tabular-nums ${
                isSelected ? "font-bold text-foreground" : "text-surface-500"
              }`}
            >
              {dateLabel}
            </span>
          </div>
        );
      })}
    </div>
  );
}
