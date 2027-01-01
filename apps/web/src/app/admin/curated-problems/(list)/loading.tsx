import { SkeletonBar } from "@/app/_components/skeleton-bar";

/**
 * 作成した問題の一覧のローディング状態
 * ローディング
 *
 * 実体（説明と「問題を作成」→ 件数 → 1 問ごとのカード）の構造・余白に合わせる。問題の数は
 * DB を読むまで分からないので、カードは 2 枚だけ出す。
 */
export default function AdminCuratedProblemsLoading() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-1">
          <SkeletonBar className="h-5 w-full max-w-2xl" tone={100} />
          <SkeletonBar className="h-5 w-2/3 max-w-md" tone={100} />
        </div>
        <SkeletonBar className="h-[38px] w-28" />
      </div>
      <SkeletonBar className="h-5 w-24" tone={100} />
      {[0, 1].map((i) => (
        <section key={i} className="admin-panel space-y-3 p-5">
          <SkeletonBar className="h-5 w-72 max-w-full" />
          <SkeletonBar className="h-56 w-full" tone={100} />
          <SkeletonBar className="h-20 w-full" tone={100} />
          <SkeletonBar className="h-5 w-40" tone={100} />
        </section>
      ))}
    </div>
  );
}
