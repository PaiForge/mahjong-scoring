import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslations } from "use-intl";
import { listedPracticeMenusFor } from "@mahjong-scoring/features/practice/table-formats";
import { practiceDisplayTitle } from "@mahjong-scoring/features/practice/practice-variant-label";
import { PRACTICE_PATH, practiceHref } from "@mahjong-scoring/features/routes";

import { LinkRow, LinkRowList } from "../components/link-row";
import { SectionTitle } from "../components/section-title";
import { TextLink } from "../components/text-link";
import { useGoToTab } from "../hooks/use-go-to-tab";
import { PracticalPracticeCard } from "../practice/components/practical-practice-card";
import { practiceScreensFor } from "../practice/registry";
import { SanmaRulesSheet } from "../sanma/sanma-rules-sheet";
import { DailyProblemSection } from "./daily-problem-section";

/**
 * 三麻のモードのホームの中身（web の `SanmaHomeSections`）
 * 三麻のホーム
 *
 * 「本日の問題（三麻）」→「おすすめの練習」（和了形の点数計算）→「三麻の練習」→
 * 「四麻と違うところ」。四麻のホームの「次にやること」（段級位の行程）と「レッスンの
 * 続き」は、どちらも四麻の問題か四麻の記録で決まるので出さない。
 */
export function SanmaHomeSections() {
  const t = useTranslations("dashboard");
  const tPractice = useTranslations("practice");
  const tAll = useTranslations();
  const router = useRouter();
  const goToTab = useGoToTab();
  const [showRules, setShowRules] = useState(false);
  const menus = listedPracticeMenusFor("sanma").filter(
    (menu) => practiceScreensFor(menu.slug) !== undefined,
  );

  return (
    <>
      <DailyProblemSection tableFormat="sanma" />

      <View style={styles.section}>
        <SectionTitle>{t("recommendedPracticeTitle")}</SectionTitle>
        <PracticalPracticeCard menu="agari-score" tableFormat="sanma" />
      </View>

      <View style={styles.section}>
        <SectionTitle>{t("sanma.practicesTitle")}</SectionTitle>
        <LinkRowList>
          {menus.map(({ slug, category }) => (
            <LinkRow
              key={slug}
              onPress={() => router.push(practiceHref(slug))}
              title={practiceDisplayTitle(tAll, slug, undefined)}
              // 完成形のキーの例: practice.categories.fu.short
              description={tPractice(`categories.${category}.short`)}
            />
          ))}
        </LinkRowList>
        <TextLink onPress={() => goToTab(PRACTICE_PATH)}>
          {t("sanma.allPractices")}
        </TextLink>
      </View>

      <View style={styles.section}>
        <SectionTitle>{t("sanma.differencesTitle")}</SectionTitle>
        <LinkRowList>
          <LinkRow
            onPress={() => setShowRules(true)}
            title={t("sanma.differencesSummary")}
          />
        </LinkRowList>
        <SanmaRulesSheet
          isOpen={showRules}
          onClose={() => setShowRules(false)}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 16,
  },
});
