import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslations } from "use-intl";
import {
  tehaiPatternGuideHref,
  tehaiPatternGuidesIn,
  type TehaiPatternGuide,
} from "@mahjong-scoring/features/tehai-patterns/guides";

import { LinkRow, LinkRowList } from "../../components/link-row";
import { SectionTitle } from "../../components/section-title";
import { useAppLocale } from "../../lib/use-app-locale";
import { themed } from "../../lib/use-theme";

/**
 * レッスンの目次の末尾に置く、手牌パターンの解説の一覧（web の `TehaiPatternGuideList`）
 * 手牌パターン解説一覧
 *
 * レッスンの順路（セクションと章の並び）の下に、別の見出しで並べる。順路の
 * 目次と同じ行（完了の印・「次はここから」を持つ章の行）にしないのは、解説が
 * 順路に属さず、完了も進捗も持たないため（進捗バーの分母にも数えない）。
 * 読みに行くだけの導線なので行リンクにする。
 *
 * 行の題はパターンの名前（答え合わせの注意書き・解説の画面の見出しと同じ）。
 *
 * その言語の辞書で読める解説が無いとき（英語の端末）は何も描かない。判定は
 * features の `tehaiPatternGuidesIn`（辞書の翻訳の進み具合）なので、英語に
 * 訳せば何も書き換えずに現れる。
 */
export function TehaiPatternGuideList() {
  const locale = useAppLocale();
  const guides = tehaiPatternGuidesIn(locale);
  if (guides.length === 0) return undefined;
  return <TehaiPatternGuideListContent guides={guides} />;
}

/**
 * 一覧の中身
 *
 * 辞書（`tehaiPatternGuides`）を引くフックを、解説が 1 件でもある言語でだけ
 * 呼ぶために分けている。辞書に無い名前空間でフックを呼ぶと、use-intl が
 * 名前空間が無いというエラーを報告する。
 */
function TehaiPatternGuideListContent({
  guides,
}: {
  readonly guides: readonly TehaiPatternGuide[];
}) {
  const styles = useStyles();
  const router = useRouter();
  const t = useTranslations("tehaiPatternGuides");
  const tPatterns = useTranslations("tehaiPatterns");
  return (
    <View style={styles.section} testID="tehai-pattern-guides">
      <SectionTitle>{t("index.sectionTitle")}</SectionTitle>
      <Text style={styles.lead}>{t("index.sectionLead")}</Text>
      <LinkRowList>
        {guides.map((guide) => (
          <LinkRow
            key={guide.key}
            onPress={() => router.push(tehaiPatternGuideHref(guide.key))}
            // 例: tehaiPatterns.patterns.pinfu-kuzure.name
            title={tPatterns(`patterns.${guide.key}.name`, { yaku: "both" })}
            // 例: tehaiPatternGuides.pages.pinfu-kuzure.listDescription
            description={t(`pages.${guide.key}.listDescription`)}
            // 例: tehai-pattern-guide-pinfu-kuzure
            testID={`tehai-pattern-guide-${guide.key}`}
          />
        ))}
      </LinkRowList>
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    section: {
      gap: 16,
    },
    lead: {
      fontSize: 15,
      lineHeight: 26,
      color: colors.surface700,
    },
  }),
);
