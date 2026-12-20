import { getTranslations } from "next-intl/server";

import { ExampleCard } from "@/app/[locale]/(user)/_components/example-card";
import {
  PINFU_KUZURE_KANCHAN_EXAMPLE,
  PINFU_KUZURE_YAKUHAI_JANTOU_EXAMPLE,
} from "@mahjong-scoring/features/tehai-patterns/pinfu-kuzure";

import { TehaiHand } from "../../../../_components/tehai-hand";
import { GuideNote } from "../../../_components/guide-note";
import { GuideParagraph } from "../../../_components/guide-paragraph";
import { GuideSection } from "../../../_components/guide-section";
import { GuideSubsectionTitle } from "../../../_components/guide-subsection-title";
import { PinfuKuzureFuTable } from "./pinfu-kuzure-fu-table";

/**
 * 「平和にならない順子手」の解説の本文
 *
 * 定義 → 平和にならない 2 つの場合（牌姿の例）→ 雀頭と待ちの全組み合わせの表 →
 * 点数計算での使い方、の順。表で「どの組み合わせでもツモ 30 符・ロン 40 符」を
 * 読者が自分で確かめられるようにしてから、覚え方に畳む。
 */
export async function PinfuKuzureGuide() {
  const [t, tCommon] = await Promise.all([
    getTranslations("tehaiPatternGuides.pages.pinfu-kuzure"),
    getTranslations("common"),
  ]);

  return (
    <div className="space-y-10">
      <GuideSection title={t("definitionTitle")}>
        <GuideParagraph preLine>{t("definitionBody1")}</GuideParagraph>
        <GuideParagraph preLine>{t("definitionBody2")}</GuideParagraph>
      </GuideSection>

      <GuideSection title={t("casesTitle")}>
        <GuideParagraph preLine>{t("casesBody1")}</GuideParagraph>

        <GuideSubsectionTitle>{t("yakuhaiJantouTitle")}</GuideSubsectionTitle>
        <GuideParagraph preLine>{t("yakuhaiJantouBody")}</GuideParagraph>
        <ExampleCard>
          <TehaiHand
            tehai={PINFU_KUZURE_YAKUHAI_JANTOU_EXAMPLE.tehai}
            agariHai={PINFU_KUZURE_YAKUHAI_JANTOU_EXAMPLE.agariHai}
            agariLabel={tCommon("tsumo")}
            agariLabelTone="light"
          />
          <GuideNote>{t("yakuhaiJantouExample")}</GuideNote>
        </ExampleCard>

        <GuideSubsectionTitle>{t("machiTitle")}</GuideSubsectionTitle>
        <GuideParagraph preLine>{t("machiBody")}</GuideParagraph>
        <ExampleCard>
          <TehaiHand
            tehai={PINFU_KUZURE_KANCHAN_EXAMPLE.tehai}
            agariHai={PINFU_KUZURE_KANCHAN_EXAMPLE.agariHai}
            agariLabel={tCommon("ron")}
            agariLabelTone="light"
          />
          <GuideNote>{t("machiExample")}</GuideNote>
        </ExampleCard>
      </GuideSection>

      <GuideSection title={t("tableTitle")}>
        <GuideParagraph preLine>{t("tableBody1")}</GuideParagraph>
        <PinfuKuzureFuTable />
        <GuideNote>{t("tableNote")}</GuideNote>
        <GuideParagraph preLine>{t("tableBody2")}</GuideParagraph>
      </GuideSection>

      <GuideSection title={t("useTitle")}>
        <GuideParagraph preLine>{t("useBody1")}</GuideParagraph>
        <GuideParagraph preLine>{t("useBody2")}</GuideParagraph>
      </GuideSection>
    </div>
  );
}
