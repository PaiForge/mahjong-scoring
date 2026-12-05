"use client";

import { useCallback, useMemo, useState } from "react";

import { useTranslations } from "next-intl";

import type { ExpHeatmapData } from "@/lib/db/get-exp-heatmap-data";
import { formatJstDayKeyLong } from "@mahjong-scoring/features/jst";
import type { SupportedLocale } from "@mahjong-scoring/features/i18n/locales";
import {
  summarizeActivity,
  type ActivityDayEntry,
} from "@mahjong-scoring/features/mypage/activity-summary";

import type { HeatmapLayout } from "../_lib/heatmap-utils";
import { LEVEL_CLASSES } from "../_lib/heatmap-level-classes";
import { ActivityBreakdown } from "./activity-breakdown";
import { HeatmapGrid } from "./heatmap-grid";
import { HeatmapBarChart } from "./heatmap-bar-chart";

interface Props {
  readonly data: ExpHeatmapData;
  readonly layout: HeatmapLayout;
  /** 「今」（ISO 8601）。レイアウトを組んだサーバーの時刻 */
  readonly now: string;
  readonly locale: SupportedLocale;
}

/**
 * EXP アクティビティヒートマップのコンテナ
 * EXPヒートマップ
 *
 * アプリのマイページ（blindfold-chess のマイページと同じ形）とそろえ、
 * 見出しに常に数字を置き、内訳を常に出す:
 *
 * - 日を選んでいなければ直近 7 日の合計と内訳、選べばその日のもの。
 *   同じ日をもう一度押すと 7 日に戻る
 * - PC 幅の 46 週の格子で 7 日より前の日を選んでも、その日の分を出す
 * - 内訳の行からその練習のマイレコードへ（`ActivityBreakdown`）
 *
 * 以前は内訳が日を選ぶまで「日付を選択すると…」の空の欄で、開いた直後に
 * 読める数字が無かった。
 */
export function ExpActivityHeatmap({ data, layout, now, locale }: Props) {
  const t = useTranslations("mypage.heatmap");
  const [selectedDate, setSelectedDate] = useState<string | undefined>(
    undefined,
  );

  const handleCellClick = useCallback((dateStr: string) => {
    setSelectedDate((prev) => (prev === dateStr ? undefined : dateStr));
  }, []);

  const shownDays = useMemo<readonly ActivityDayEntry[]>(
    () =>
      (selectedDate === undefined ? layout.recentDays : [selectedDate]).map(
        (date) => ({
          date,
          exp: data.daily[date] ?? 0,
          expByMenuType: data.dailyByModule[date] ?? {},
        }),
      ),
    [data, layout.recentDays, selectedDate],
  );
  const { total } = summarizeActivity(shownDays, undefined);

  return (
    <div className="space-y-4">
      <div role="status" aria-live="polite">
        <p className="text-sm text-surface-500">
          {selectedDate === undefined
            ? t("lastDays", { days: layout.recentDays.length })
            : formatJstDayKeyLong(selectedDate, locale)}
        </p>
        <p className="text-3xl font-bold tabular-nums text-foreground">
          {total} {t("expSuffix")}
        </p>
      </div>

      {/* デスクトップ: 46 週ヒートマップ */}
      <div className="hidden overflow-x-auto md:flex md:justify-center">
        <HeatmapGrid
          layout={layout}
          daily={data.daily}
          selectedDate={selectedDate}
          onCellClick={handleCellClick}
        />
      </div>
      {/* モバイル: 直近 7 日間のバーチャート */}
      <div className="block md:hidden">
        <HeatmapBarChart
          layout={layout}
          daily={data.daily}
          selectedDate={selectedDate}
          onCellClick={handleCellClick}
        />
      </div>

      {/* レジェンド — デスクトップのみ */}
      <div
        className="hidden items-center justify-end text-xs text-surface-500 md:flex"
        aria-label={t("legendAriaLabel")}
      >
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span>{t("less")}</span>
          {[0, 1, 2, 3, 4].map((level) => (
            <div
              key={level}
              className={`size-3 rounded-sm ${LEVEL_CLASSES[level]}`}
            />
          ))}
          <span>{t("more")}</span>
        </div>
      </div>

      <hr className="border-panel" />

      <ActivityBreakdown
        days={shownDays}
        isDaySelected={selectedDate !== undefined}
        recentDaysCount={layout.recentDays.length}
        now={now}
        locale={locale}
      />
    </div>
  );
}
