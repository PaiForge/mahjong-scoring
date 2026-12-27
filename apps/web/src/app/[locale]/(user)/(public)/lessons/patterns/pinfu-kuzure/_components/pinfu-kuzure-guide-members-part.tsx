import { getTranslations } from "next-intl/server";

import { GuideNote } from "../../../_components/guide-note";
import { GuideParagraph } from "../../../_components/guide-paragraph";
import { GuideSection } from "../../../_components/guide-section";
import { PinfuKuzureFuTable } from "./pinfu-kuzure-fu-table";

/**
 * 「平和にならない順子手」の解説の本文のうち、会員だけが読める後半
 *
 * 雀頭と待ちの全組み合わせの表 → 点数計算での使い方。表で「どの組み合わせでも
 * ツモ 30 符・ロン 40 符」を読者が自分で確かめられるようにしてから、覚え方に畳む。
 * ページから直接描かず、`renderTehaiPatternGuideMembersPart` を通す。
 */
export async function PinfuKuzureGuideMembersPart() {
  const t = await getTranslations("tehaiPatternGuides.pages.pinfu-kuzure");

  return (
    <div className="space-y-10">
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
