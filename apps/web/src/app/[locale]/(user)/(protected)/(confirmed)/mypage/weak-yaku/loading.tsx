import { ContentContainer } from "@/app/[locale]/(user)/_components/content-container";
import { PageTitlePlaceholder } from "@/app/[locale]/(user)/_components/page-title";
import { SectionTitleSkeleton } from "@/app/[locale]/(user)/_components/section-title-skeleton";
import { SkeletonBar } from "@/app/_components/skeleton-bar";

/**
 * `/mypage/weak-yaku` の読み込み中
 *
 * 本文と同じ並び（導入の 2 行 → 見出し → 役のカード）を灰色で描く。
 */
export default function Loading() {
  return (
    <ContentContainer>
      <PageTitlePlaceholder width="w-24" />

      <div className="space-y-8">
        <div className="space-y-2">
          <SkeletonBar className="h-4 w-full" tone={100} />
          <SkeletonBar className="h-4 w-28" />
        </div>
        <section>
          <SectionTitleSkeleton />
          <div className="space-y-3">
            {Array.from({ length: 2 }, (_, i) => (
              <SkeletonBar
                key={i}
                radius="xl"
                className="h-40 w-full"
                tone={100}
              />
            ))}
          </div>
        </section>
      </div>
    </ContentContainer>
  );
}
