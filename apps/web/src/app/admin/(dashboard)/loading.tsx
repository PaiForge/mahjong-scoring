import { SkeletonBar } from "@/app/_components/skeleton-bar";
import { DateRangePickerSkeleton } from "@/app/admin/_components/date-range-picker-skeleton";

/**
 * ダッシュボード（admin/page.tsx）のローディング状態。
 *
 * admin レイアウトはシェル（サイドバー）を即時描画し、ページ側で
 * `requireAdminPage()`（認証）と集計を待つ。その待機をこの 1 枚で覆う。最初に開く
 * 期間別の表示（説明 → 表示の切り替え → 期間ピッカー → KPI のカード 3 枚 → 日次推移）の
 * 構造・余白に合わせて CLS を防ぐ。サマリーを直接開いたときも同じものが出る
 * （loading.tsx は検索パラメータを読めない）。
 *
 * ダッシュボード（page.tsx）と一緒に route group `(dashboard)` に置き、他の管理
 * ページの祖先にならないようにしている。admin/loading.tsx に置くと users 等の
 * loading.tsx と入れ子になり、プリフェッチがこちらしか取らないため個別スケルトンが
 * 機能しなくなる（`loading-boundaries.test.ts` が検査する）。
 * ローディング
 */
export default function AdminDashboardLoading() {
  return (
    <>
      <SkeletonBar className="mb-6 h-5 w-2/3 max-w-md" tone={100} />

      <div className="space-y-6">
        {/* 期間別 / サマリーの切り替え */}
        <SkeletonBar radius="lg" className="h-[42px] w-[196px]" tone={100} />

        <div className="space-y-2">
          <DateRangePickerSkeleton />
          <SkeletonBar className="h-4 w-80 max-w-full" tone={100} />
        </div>

        {/* KPI のカード */}
        <div className="grid gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <div
              key={i}
              className="rounded-xl border border-surface-200 bg-white p-5"
            >
              <SkeletonBar className="h-5 w-32" tone={100} />
              <SkeletonBar className="mt-1 h-9 w-16" />
              <SkeletonBar className="mt-2 mb-3 h-5 w-full" tone={100} />
              <SkeletonBar className="h-7 w-full" tone={100} />
            </div>
          ))}
        </div>

        {/* 選んだ KPI の日次推移 */}
        <section className="admin-panel p-6">
          <SkeletonBar className="mb-4 h-7 w-64" />
          <SkeletonBar className="h-[280px] w-full" tone={100} />
          <SkeletonBar className="mt-3 h-4 w-full" tone={100} />
          <SkeletonBar className="mt-3 h-4 w-2/3" tone={100} />
        </section>
      </div>
    </>
  );
}
