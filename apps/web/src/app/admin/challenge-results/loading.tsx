import { SkeletonBar } from "@/app/_components/skeleton-bar";
import { AdminPageTitlePlaceholder } from "@/app/admin/_components/admin-page-title";
import {
  LogFilterSkeleton,
  TableSkeleton,
} from "@/app/admin/_components/table-skeleton";

/**
 * チャレンジ記録のローディング状態
 * ローディング
 *
 * 実体（タイトル → 説明 → 絞り込み → 件数 → 表）の構造に合わせる。列数は
 * `page.tsx` の `COLUMNS` と同じ 9。
 */
export default function AdminChallengeResultsLoading() {
  return (
    <div className="space-y-6">
      <div>
        <AdminPageTitlePlaceholder width="w-40" className="mb-2" />
        <SkeletonBar className="h-5 w-full max-w-2xl" tone={100} />
      </div>
      <LogFilterSkeleton fields={3} />
      <SkeletonBar className="h-5 w-24" tone={100} />
      <TableSkeleton columns={9} />
    </div>
  );
}
