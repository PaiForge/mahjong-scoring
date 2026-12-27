import { TableSkeleton } from "@/app/admin/_components/table-skeleton";
import { SkeletonBar } from "@/app/_components/skeleton-bar";

import { BENEFIT_GRANT_TABLE_COLUMNS } from "./_lib/table-columns";

/**
 * 特典の手動付与一覧のローディング状態
 * ローディング
 */
export default function Loading() {
  return (
    <div className="space-y-6">
      <SkeletonBar className="h-5 w-96 max-w-full" tone={100} />
      <TableSkeleton columns={BENEFIT_GRANT_TABLE_COLUMNS.length} />
    </div>
  );
}
