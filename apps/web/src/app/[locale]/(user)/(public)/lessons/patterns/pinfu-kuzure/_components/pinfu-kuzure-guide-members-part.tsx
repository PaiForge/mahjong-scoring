import { getTranslations } from "next-intl/server";

import { GuideNote } from "../../../_components/guide-note";
import { GuideParagraph } from "../../../_components/guide-paragraph";
import { GuideSection } from "../../../_components/guide-section";
import { FillerText } from "../../_components/filler-text";
import { PinfuKuzureFuTable } from "./pinfu-kuzure-fu-table";

/**
 * 「平和にならない順子手」の解説の本文のうち、会員だけが読める後半
 *
 * 雀頭と待ちの全組み合わせの表 → 点数計算での使い方。表で「どの組み合わせでも
 * ツモ 30 符・ロン 40 符」を読者が自分で確かめられるようにしてから、覚え方に畳む。
 * 本文は `renderTehaiPatternGuideMembersPart` を通して描く。ページから直接描くのは
 * `veiled` のときだけ — 見出しと表の列名のほかは同じ長さの埋め草になり、未ログインの
 * 人に続きの分量と形を見せる（スモークの下に敷く）。同じ部品で描くので、本文を
 * 直せば分量も追随する。
 */
export async function PinfuKuzureGuideMembersPart({
  veiled = false,
}: {
  /** 本文を埋め草にするか。段落を足したら `body` を通す（通さないと本文が漏れる） */
  readonly veiled?: boolean;
}) {
  const t = await getTranslations("tehaiPatternGuides.pages.pinfu-kuzure");
  const body = (text: string) =>
    veiled ? <FillerText>{text}</FillerText> : text;

  return (
    <div className="space-y-10">
      <GuideSection title={t("tableTitle")}>
        <GuideParagraph preLine>{body(t("tableBody1"))}</GuideParagraph>
        <PinfuKuzureFuTable veiled={veiled} />
        <GuideNote>{body(t("tableNote"))}</GuideNote>
        <GuideParagraph preLine>{body(t("tableBody2"))}</GuideParagraph>
      </GuideSection>

      <GuideSection title={t("useTitle")}>
        <GuideParagraph preLine>{body(t("useBody1"))}</GuideParagraph>
        <GuideParagraph preLine>{body(t("useBody2"))}</GuideParagraph>
      </GuideSection>
    </div>
  );
}
