import { AdminPageTitlePlaceholder } from "@/app/admin/_components/admin-page-title";
import { DateRangePickerSkeleton } from "@/app/admin/_components/date-range-picker-skeleton";
import { SkeletonBar } from "@/app/_components/skeleton-bar";

/**
 * ダッシュボード（admin/page.tsx）のローディング状態。
 *
 * admin レイアウトはシェル（サイドバー）を即時描画し、ページ側で
 * `requireAdminPage()`（認証）と新規ユーザー・アクティブユーザーの集計を待つ。その待機をこの 1 枚で
 * 覆う。実体（タイトル → 説明 → 期間ピッカー → サマリーカード 3 枚 → 日次推移の
 * チャート 2 つ）の構造・余白に合わせて CLS を防ぐ。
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
      <AdminPageTitlePlaceholder width="w-40" className="mb-2" />
      <SkeletonBar className="mb-6 h-5 w-2/3 max-w-md" tone={100} />

      <div className="space-y-6">
        <DateRangePickerSkeleton />

        {/* サマリーカード（新規・アクティブ・1 日あたりの平均） */}
        <div className="grid gap-6 sm:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <section key={i} className="admin-kpi space-y-2">
              <SkeletonBar className="h-5 w-40" tone={100} />
              <SkeletonBar className="h-14 w-20" />
              <SkeletonBar className="h-4 w-48" tone={100} />
            </section>
          ))}
        </div>

        {/* アクティブユーザーの日次推移（説明文 2 行 + チャート） */}
        <section className="admin-panel p-6">
          <SkeletonBar className="mb-4 h-7 w-64" />
          <SkeletonBar className="mb-2 h-5 w-full" tone={100} />
          <SkeletonBar className="mb-4 h-5 w-2/3" tone={100} />
          <SkeletonBar className="h-[300px] w-full" tone={100} />
        </section>

        {/* 新規ユーザーの日次推移 */}
        <section className="admin-panel p-6">
          <SkeletonBar className="mb-4 h-7 w-48" />
          <SkeletonBar className="h-[300px] w-full" tone={100} />
        </section>
      </div>
    </>
  );
}
