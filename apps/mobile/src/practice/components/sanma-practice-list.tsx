import { StyleSheet, View } from "react-native";
import { useTranslations } from "use-intl";
import { listedPracticeMenusFor } from "@mahjong-scoring/features/practice/table-formats";

import { CollectionGrid } from "../../components/collection-grid";
import { SectionTitle } from "../../components/section-title";
import { practiceScreensFor } from "../registry";
import { PracticalPracticeCard } from "./practical-practice-card";
import { PracticeCard } from "./practice-card";

/**
 * 三麻のモードの練習一覧（web の `SanmaPracticeList`）
 * 三麻の練習一覧
 *
 * 三麻で出題できる練習だけを、実戦練習（和了形の点数計算）→ 基礎練習の順に並べる。
 * 四麻の一覧にある、基礎 / 実戦の切り替えと絞り込み・級の印と関連する級・「挑戦済み」の
 * 印（四麻の記録から付けている）・聴牌形の点数計算は出さない。理由は web の同名の部品の
 * TSDoc。三麻に対応した基礎練習が 1 つも無いあいだは、基礎練習の節ごと出さない。
 */
export function SanmaPracticeList({ gap }: { readonly gap: number }) {
  const t = useTranslations("practice");
  const menus = listedPracticeMenusFor("sanma").filter(
    (menu) => practiceScreensFor(menu.slug) !== undefined,
  );
  return (
    <View style={styles.list}>
      <View style={styles.section}>
        <SectionTitle>{t("modes.practical")}</SectionTitle>
        <PracticalPracticeCard menu="agari-score" tableFormat="sanma" />
      </View>
      {menus.length > 0 && (
        <View style={styles.section}>
          <SectionTitle>{t("modes.basic")}</SectionTitle>
          <CollectionGrid gap={gap}>
            {menus.map(({ slug }) => (
              <PracticeCard key={slug} slug={slug} tableFormat="sanma" />
            ))}
          </CollectionGrid>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 32,
  },
  section: {
    gap: 16,
  },
});
