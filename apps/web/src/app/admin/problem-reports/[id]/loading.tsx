import { SkeletonBar } from "@/app/_components/skeleton-bar";

/**
 * 問題の報告の詳細のローディング状態
 * ローディング
 */
export default function Loading() {
  return (
    <div className="space-y-6">
      <SkeletonBar className="h-5 w-32" tone={100} />
      <SkeletonBar className="h-6 w-16" />
      <div className="grid gap-6 lg:grid-cols-2">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <SkeletonBar key={i} className="h-48 w-full" radius="lg" tone={100} />
        ))}
      </div>
    </div>
  );
}
