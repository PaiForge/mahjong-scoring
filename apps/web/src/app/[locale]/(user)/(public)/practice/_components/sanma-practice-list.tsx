import { getTranslations } from "next-intl/server";
import { listedPracticeMenusFor } from "@mahjong-scoring/features/practice/table-formats";

import { SectionTitle } from "@/app/[locale]/(user)/_components/section-title";

import { CatalogPracticeCard } from "./catalog-practice-card";
import { AgariScorePracticeBanner } from "./practical-practice-banners";

/**
 * 三麻のモードの練習一覧
 * 三麻の練習一覧
 *
 * Server Component。三麻で出題できる練習だけを、実戦練習（和了形の点数計算）→
 * 基礎練習の順に 1 ページで並べる。
 *
 * 四麻の一覧にある次のものは出さない:
 * - 基礎 / 実戦のタブ — 実戦は和了形の点数計算 1 枚だけで、分けると 1 枚だけの面ができる
 * - 分野の絞り込み — 10 枚ほどを、四麻の一覧と同じ順（役 → 符 → 点数）に並べれば見渡せる
 * - 級の印・級での絞り込み・関連する段級位 — 段級位は四麻だけ
 * - 「挑戦済み」の印 — 四麻の記録から付けているため、三麻の一覧に出すと嘘になる
 * - 聴牌形の点数計算 — 三麻に対応していない
 */
export async function SanmaPracticeList() {
  const t = await getTranslations("practice");

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <SectionTitle>{t("modes.practical")}</SectionTitle>
        <AgariScorePracticeBanner tableFormat="sanma" />
      </section>

      <section className="space-y-4">
        <SectionTitle>{t("modes.basic")}</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          {listedPracticeMenusFor("sanma").map(({ slug }) => (
            <CatalogPracticeCard key={slug} slug={slug} tableFormat="sanma" />
          ))}
        </div>
      </section>
    </div>
  );
}
