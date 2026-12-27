import { useTranslations } from "use-intl";
import { stripTermMarkup } from "@mahjong-scoring/features/glossary/term-markup";
import {
  PINFU_KUZURE_KANCHAN_EXAMPLE,
  PINFU_KUZURE_YAKUHAI_JANTOU_EXAMPLE,
  pinfuKuzureFuRows,
} from "@mahjong-scoring/features/tehai-patterns/pinfu-kuzure";

import { useAuth } from "../../auth/use-auth";
import { TehaiHand } from "../../board/tehai-hand";
import { DataTable } from "../../components/data-table";
import { ExampleCard } from "../components/example-card";
import {
  GuideBody,
  GuideSection,
  GuideStack,
} from "../components/guide-section";
import {
  GuideNote,
  GuideParagraph,
  GuideSubsectionTitle,
} from "../components/guide-text";
import { PlainCell, StrongCell } from "../components/table-cells";

/**
 * 平和にならない順子手の、雀頭と待ちの組み合わせごとの符の表（web の `PinfuKuzureFuTable`）
 * 平和にならない順子手の符の表
 *
 * 行は features の `pinfuKuzureFuRows()`（平和の 1 通りを除く全組み合わせ）。
 * ツモ・ロンの欄は切り上げ前の合計と切り上げた後の符を「24符 → 30符」と並べ、
 * どの行も同じ 30 符・40 符に着くことを縦に読めるようにする。4 列を電話の幅に
 * 収めるので余白は詰め、符の欄は矢印の後ろで折り返す（合計が上、符が下）。
 */
function PinfuKuzureFuTable() {
  const t = useTranslations("tehaiPatternGuides");
  const fuCell = (total: number, fu: number) =>
    t("common.fuRounded", { total, fu });

  return (
    <DataTable
      density="dense"
      columns={[
        { label: t("pages.pinfu-kuzure.colJantou"), flex: 1.5 },
        { label: t("pages.pinfu-kuzure.colMachi"), flex: 1.3 },
        { label: t("pages.pinfu-kuzure.colTsumo"), align: "right", flex: 1 },
        { label: t("pages.pinfu-kuzure.colRon"), align: "right", flex: 1 },
      ]}
      rows={pinfuKuzureFuRows().map((row) => [
        <PlainCell key="jantou">
          {/* 例: tehaiPatternGuides.pages.pinfu-kuzure.jantou.yakuhai */}
          {t(`pages.pinfu-kuzure.jantou.${row.jantou}`)}
        </PlainCell>,
        <PlainCell key="machi">
          {/* 例: tehaiPatternGuides.pages.pinfu-kuzure.machi.other */}
          {t(`pages.pinfu-kuzure.machi.${row.machi}`)}
        </PlainCell>,
        <StrongCell key="tsumo">
          {fuCell(row.tsumoTotal, row.tsumoFu)}
        </StrongCell>,
        <StrongCell key="ron">{fuCell(row.ronTotal, row.ronFu)}</StrongCell>,
      ])}
    />
  );
}

/**
 * 「平和にならない順子手」の解説の本文のうち、誰でも読める前半（web の `PinfuKuzureGuide`）
 *
 * 定義（結論の「ツモ 30 符・ロン 40 符」を含む）→ 平和にならない 2 つの場合（牌姿の例）。
 */
export function PinfuKuzureGuide() {
  const t = useTranslations("tehaiPatternGuides.pages.pinfu-kuzure");
  const tCommon = useTranslations("common");

  return (
    <GuideBody>
      <GuideSection title={t("definitionTitle")}>
        <GuideParagraph>{t("definitionBody1")}</GuideParagraph>
        <GuideParagraph>{t("definitionBody2")}</GuideParagraph>
      </GuideSection>

      <GuideSection title={t("casesTitle")}>
        <GuideParagraph>{t("casesBody1")}</GuideParagraph>

        <GuideStack gap={32}>
          <GuideStack gap={16}>
            <GuideSubsectionTitle>
              {t("yakuhaiJantouTitle")}
            </GuideSubsectionTitle>
            <GuideParagraph>{t("yakuhaiJantouBody")}</GuideParagraph>
            <ExampleCard>
              <TehaiHand
                tehai={PINFU_KUZURE_YAKUHAI_JANTOU_EXAMPLE.tehai}
                agariHai={PINFU_KUZURE_YAKUHAI_JANTOU_EXAMPLE.agariHai}
                agariLabel={tCommon("tsumo")}
                agariLabelTone="light"
              />
              <GuideNote>{t("yakuhaiJantouExample")}</GuideNote>
            </ExampleCard>
          </GuideStack>

          <GuideStack gap={16}>
            <GuideSubsectionTitle>{t("machiTitle")}</GuideSubsectionTitle>
            <GuideParagraph>{t("machiBody")}</GuideParagraph>
            <ExampleCard>
              <TehaiHand
                tehai={PINFU_KUZURE_KANCHAN_EXAMPLE.tehai}
                agariHai={PINFU_KUZURE_KANCHAN_EXAMPLE.agariHai}
                agariLabel={tCommon("ron")}
                agariLabelTone="light"
              />
              <GuideNote>{t("machiExample")}</GuideNote>
            </ExampleCard>
          </GuideStack>
        </GuideStack>
      </GuideSection>
    </GuideBody>
  );
}

/**
 * 「平和にならない順子手」の解説の本文のうち、会員だけが読める後半
 * （web の `PinfuKuzureGuideMembersPart`）
 *
 * 雀頭と待ちの全組み合わせの表 → 点数計算での使い方。表で「どの組み合わせでも
 * ツモ 30 符・ロン 40 符」を読者が自分で確かめられるようにしてから、覚え方に畳む。
 */
export function PinfuKuzureGuideMembersPart() {
  const t = useTranslations("tehaiPatternGuides.pages.pinfu-kuzure");

  return (
    <GuideBody>
      <GuideSection title={t("tableTitle")}>
        <GuideParagraph>{t("tableBody1")}</GuideParagraph>
        <PinfuKuzureFuTable />
        <GuideNote>{t("tableNote")}</GuideNote>
        <GuideParagraph>{t("tableBody2")}</GuideParagraph>
      </GuideSection>

      <GuideSection title={t("useTitle")}>
        <GuideParagraph>{t("useBody1")}</GuideParagraph>
        <GuideParagraph>{t("useBody2")}</GuideParagraph>
      </GuideSection>
    </GuideBody>
  );
}

/**
 * 後半のうち、ゲストにも見せる冒頭（表の節の見出しと最初の段落）
 *
 * 画面が薄れて終わる形で描く（`MembersOnlyGate` の `teaser`）。後半の先頭と同じ
 * 中身にし、ログインしたときに読んでいた所からそのまま続くようにする。
 */
export function PinfuKuzureGuideTeaser() {
  const t = useTranslations("tehaiPatternGuides.pages.pinfu-kuzure");
  return (
    <GuideSection title={t("tableTitle")}>
      <GuideParagraph>{t("tableBody1")}</GuideParagraph>
    </GuideSection>
  );
}

/** 後半に何が残っているか（ゲストへの案内に鍵を付けて並べる） */
export function usePinfuKuzureMembersContents(): readonly string[] {
  const t = useTranslations(
    "tehaiPatternGuides.pages.pinfu-kuzure.membersOnlyContents",
  );
  return [t("table", { count: pinfuKuzureFuRows().length }), t("use")];
}

/**
 * 「平和にならない順子手」の解説の要点（web の `tehaiPatternGuideDigest`）
 *
 * 答え合わせから開くシートの中身。定義と「ツモ 30 符・ロン 40 符」の結論に、
 * 会員にだけその根拠の表を添える。ゲストには表を出さないだけで登録は勧めない
 * （盤面の途中なので、案内は「解説ページを見る」の先の画面に任せる）。用語のマークアップは解いて地の文にする — 用語の
 * リンクを残すと、要点のシートの上に用語のシートが重なる。
 */
export function PinfuKuzureDigest() {
  const { status } = useAuth();
  const t = useTranslations("tehaiPatternGuides.pages.pinfu-kuzure");
  return (
    <GuideStack gap={16}>
      <GuideParagraph>{stripTermMarkup(t("definitionBody1"))}</GuideParagraph>
      <GuideParagraph>{stripTermMarkup(t("definitionBody2"))}</GuideParagraph>
      {/* ログインを出せないビルド（unavailable）では表も出す（MembersOnlyGate と同じ） */}
      {(status === "signedIn" || status === "unavailable") && (
        <PinfuKuzureFuTable />
      )}
    </GuideStack>
  );
}
