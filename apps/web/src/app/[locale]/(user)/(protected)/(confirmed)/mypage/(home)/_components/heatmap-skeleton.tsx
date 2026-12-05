import { SkeletonBar } from "@/app/_components/skeleton-bar";

import { DESKTOP_WEEKS } from "../_lib/heatmap-utils";

/**
 * モバイルのバーチャート用プレースホルダの高さ。
 *
 * 実描画は当日までの EXP に応じて毎回変わるが、スケルトンは SSR/CSR で
 * 一致する必要があるため乱数を使わず固定値を並べる。日付のラベル（16px）と
 * gap（4px）を足しても `HeatmapBarChart` と同じ 140px の枠に収まる。
 * Tailwind はリテラルなクラス名しか検出しないため、数値からクラスを組み立てない。
 */
const BAR_HEIGHT_CLASSES = [
  "h-[52px]",
  "h-[88px]",
  "h-[36px]",
  "h-[100px]",
  "h-[64px]",
  "h-[76px]",
  "h-[44px]",
] as const;

/** 凡例の色見本の数（`ExpActivityHeatmap` の 0–4 と対応） */
const LEGEND_LEVELS = [0, 1, 2, 3, 4] as const;

/**
 * EXP アクティビティヒートマップのスケルトン
 * ヒートマップスケルトン
 *
 * `ExpActivityHeatmap` と同じ構造（見出しの合計 / デスクトップのマス目グリッド /
 * モバイルの 7 日バーチャート / 凡例 / 区切り線 / 内訳）を同じ寸法で描画し、
 * データ到着時にレイアウトが動かないようにする。マス目のトーンは活動なし
 * （レベル 0）の `bg-surface-200` と同じで、実描画の「まだ塗られていない状態」に
 * 一致する。内訳は 1 行分（内訳の無い週の案内と同じ 44px の行）を置く。
 */
export function HeatmapSkeleton() {
  return (
    <div className="space-y-4">
      {/* 見出しの期間（text-sm = 20px 行）と合計（text-3xl = 36px 行） */}
      <div>
        <div className="flex h-5 items-center">
          <SkeletonBar className="h-3.5 w-20" />
        </div>
        <div className="flex h-9 items-center">
          <SkeletonBar className="h-7 w-36" />
        </div>
      </div>

      {/* デスクトップ: 46 週グリッド */}
      <div className="hidden overflow-x-auto md:flex md:justify-center">
        <div
          className="inline-grid"
          style={{ gridTemplateColumns: "auto 1fr" }}
        >
          {/* 曜日ラベル列の幅（text-xs の 1 文字 + pr-1.5）を予約する */}
          <div className="w-[18px]" />
          {/* 月ラベル行。文字は出さず高さだけ確保する */}
          <div className="flex gap-[3px]">
            {Array.from({ length: DESKTOP_WEEKS }, (_, weekIdx) => (
              <div key={weekIdx} className="size-3" />
            ))}
          </div>

          {Array.from({ length: 7 }, (_row, dayIdx) => (
            <div key={dayIdx} className="contents">
              <div className="h-3 w-[18px]" />
              <div className="flex gap-[3px]">
                {Array.from({ length: DESKTOP_WEEKS }, (_, weekIdx) => (
                  <SkeletonBar key={weekIdx} radius="sm" className="size-3" />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* モバイル: 直近 7 日間のバーチャート */}
      <div className="block md:hidden">
        <div className="flex h-[140px] items-end gap-2">
          {BAR_HEIGHT_CLASSES.map((heightClass, index) => (
            <div
              key={index}
              className="flex flex-1 flex-col items-center gap-1"
            >
              <SkeletonBar radius="sm" className={`w-full ${heightClass}`} />
              {/* 日付ラベル（text-xs = 16px 行） */}
              <SkeletonBar className="h-4 w-8" />
            </div>
          ))}
        </div>
      </div>

      {/* 凡例 — デスクトップのみ。実描画は text-xs の行なので高さ 16px */}
      <div className="hidden h-4 items-center justify-end gap-1.5 md:flex">
        <SkeletonBar className="h-3 w-4" />
        {LEGEND_LEVELS.map((level) => (
          <SkeletonBar key={level} radius="sm" className="size-3" />
        ))}
        <SkeletonBar className="h-3 w-4" />
      </div>

      <hr className="border-panel" />

      {/* 内訳の 1 行（アイコンの地 28px・練習名） */}
      <div className="flex min-h-11 items-center gap-2.5">
        <SkeletonBar radius="lg" className="size-7 shrink-0" />
        <SkeletonBar className="h-3.5 w-32" />
      </div>
    </div>
  );
}
