"use client";

import { parseAsString, useQueryStates } from "nuqs";

import {
  daysAgo,
  today,
  yesterday,
} from "@/app/admin/_lib/dashboard/date-utils";
import { ADMIN_INPUT_CLASSES } from "../_lib/input-classes";

interface DateRangePickerProps {
  readonly startDate: string;
  readonly endDate: string;
  readonly labels: {
    readonly from: string;
    readonly to: string;
    readonly presets: string;
    readonly today: string;
    readonly yesterday: string;
    readonly past7days: string;
    readonly past28days: string;
    readonly past90days: string;
  };
}

/**
 * ダッシュボードの集計期間を選ぶ日付レンジピッカー。
 * 期間は URL クエリ（from / to）に保持し、サーバー側で再集計する。
 * 期間ピッカー
 *
 * @design 既定値と同じ日付も URL に残す（`clearOnDefault: false`）
 * 統計のページは既定の期間をプロセスの起動時に 1 回だけ計算する。「本日」を選んだ
 * ときに既定値と同じだからと URL から省くと、日をまたいで動いているプロセスは
 * 起動した日を「今日」として読む。
 *
 * @design 「本日」と「昨日」を別に置く
 * 本日はまだ終わっていないので、前日と比べると少なく出る。1 日分を公平に比べられる
 * 最後の日が昨日。
 */
export function DateRangePicker({
  startDate,
  endDate,
  labels,
}: DateRangePickerProps) {
  // 既定値・上限・プリセットで同じ「今日」を使うため、ここで1回だけ解決する
  // oxlint-disable-next-line react/purity -- 使うのは日付までで、描き直しで時刻がずれても表示は変わらない
  const now = new Date();

  const [, setParams] = useQueryStates(
    {
      from: parseAsString.withDefault(daysAgo(28, now)),
      to: parseAsString.withDefault(today(now)),
    },
    { shallow: false, clearOnDefault: false },
  );

  const presets = [
    { label: labels.today, from: today(now), to: today(now) },
    { label: labels.yesterday, from: yesterday(now), to: yesterday(now) },
    { label: labels.past7days, from: daysAgo(7, now), to: today(now) },
    { label: labels.past28days, from: daysAgo(28, now), to: today(now) },
    { label: labels.past90days, from: daysAgo(90, now), to: today(now) },
  ] as const;

  return (
    <div className="admin-filter flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2">
        <label htmlFor="date-from" className="w-12 text-sm text-surface-500">
          {labels.from}
        </label>
        <input
          id="date-from"
          type="date"
          value={startDate}
          max={endDate}
          onChange={(e) => setParams({ from: e.target.value })}
          className={`w-40 ${ADMIN_INPUT_CLASSES}`}
        />
      </div>
      <div className="flex items-center gap-2">
        <label htmlFor="date-to" className="w-12 text-sm text-surface-500">
          {labels.to}
        </label>
        <input
          id="date-to"
          type="date"
          value={endDate}
          min={startDate}
          max={today(now)}
          onChange={(e) => setParams({ to: e.target.value })}
          className={`w-40 ${ADMIN_INPUT_CLASSES}`}
        />
      </div>
      <div
        role="group"
        aria-label={labels.presets}
        className="flex flex-wrap rounded-lg border border-surface-300 bg-white p-0.5"
      >
        {presets.map((preset) => {
          const isActive = startDate === preset.from && endDate === preset.to;

          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => setParams({ from: preset.from, to: preset.to })}
              aria-pressed={isActive}
              className={`h-8 w-20 rounded-md text-xs font-medium transition-colors ${
                isActive
                  ? "bg-primary-600 text-white"
                  : "text-surface-500 hover:bg-surface-100 hover:text-surface-900"
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
