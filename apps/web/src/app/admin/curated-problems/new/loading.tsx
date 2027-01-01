import { SkeletonBar } from "@/app/_components/skeleton-bar";

function Field({ className = "" }: { readonly className?: string }) {
  return (
    <div className={className}>
      <SkeletonBar className="mb-1 h-5 w-24" tone={100} />
      <SkeletonBar className="h-[38px] w-full" />
    </div>
  );
}

/**
 * 問題の作成のローディング状態
 * ローディング
 *
 * 実体（左に入力欄、右にプレビュー。狭い画面では縦に並ぶ）の配置に合わせる。
 */
export default function NewCuratedProblemLoading() {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-2" aria-hidden="true">
      <div className="admin-panel space-y-5 p-5 sm:p-7">
        <SkeletonBar className="h-10 w-full" tone={100} />
        <div className="flex flex-wrap gap-4">
          <Field className="min-w-0 flex-1" />
          <Field className="w-32" />
        </div>
        <Field />
        <SkeletonBar className="h-12 w-full" tone={100} />
        <div className="flex flex-wrap gap-4">
          <Field className="min-w-0 flex-1" />
          <Field className="w-32" />
        </div>
        <div className="flex flex-wrap gap-4">
          <Field className="w-32" />
          <Field className="w-32" />
        </div>
        <Field />
        <SkeletonBar className="h-5 w-40" />
        <div>
          <SkeletonBar className="mb-1 h-5 w-24" tone={100} />
          <SkeletonBar className="h-[110px] w-full" />
        </div>
        <div className="flex gap-3 pt-2">
          <SkeletonBar className="h-[38px] w-20" />
          <SkeletonBar className="h-[38px] w-28" tone={100} />
        </div>
      </div>
      <div className="admin-panel space-y-3 p-5 sm:p-7">
        <SkeletonBar className="h-5 w-24" />
        <SkeletonBar className="h-5 w-2/3" tone={100} />
      </div>
    </div>
  );
}
