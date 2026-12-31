import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslations } from "use-intl";
import type { TableFormat } from "@mahjong-scoring/core";
import {
  practiceMenuFromCatalog,
  relatedChaptersForPractice,
} from "@mahjong-scoring/features/practice/catalog";
import { practiceDisplayTitle } from "@mahjong-scoring/features/practice/practice-variant-label";
import { practiceCardVisual } from "@mahjong-scoring/features/practice/card-visual";
import { practiceMenuBySlug } from "@mahjong-scoring/features/practice-menu-types";
import type { PracticeMenuSlug } from "@mahjong-scoring/features/practice-menu-types";
import {
  chapterHref,
  practiceHref,
  rankHref,
} from "@mahjong-scoring/features/routes";

import { BeltPill } from "../../components/belt-pill";
import { Chip, chipForeground } from "../../components/chip";
import {
  BookIcon,
  CheckIcon,
  ChevronRightIcon,
  PracticeIcon,
} from "../../components/icons/icons";
import { themed, useColors } from "../../lib/use-theme";
import { linkCardStyle } from "../../lib/link-card-styles";
import { PracticeCardVisual } from "./practice-card-visual";

/**
 * 練習一覧のカード（web の `CatalogPracticeCard`）
 *
 * 練習のアイコンと練習名・レッスンへのアイコン・身につく段級位・例示の帯・「くわしく見る」。カードは
 * 説明画面へ移動するだけで練習は始まらないので、影を持たせない（web と同じ細枠）。
 *
 * レッスンのアイコンと段級位のピルはカードの中の別の行き先（その練習を最初に扱う
 * レッスン / その級の詳細）で、押すとカードではなくそちらへ移動する（web と同じ）。
 *
 * チャレンジを 1 回でも終えた練習は、下段の左に「挑戦済み」の印を出す（`attempted`）。
 * 道場の「練習する」の段と同じ印・同じ数え方で、級で絞った一覧から
 * 「練習する 2 / 4」の残りがどれかを見分けるためのもの。未挑戦の側に
 * 印を付けないのは、何も始めていない人の一覧が全部「未挑戦」で埋まるため。
 */
export function PracticeCard({
  slug,
  variant,
  attempted = false,
  tableFormat = "yonma",
}: {
  readonly slug: PracticeMenuSlug;
  /**
   * 送り先のバリアント。渡すと行き先に `?variant=` を載せ、練習名に
   * バリアント名を添える（「点数表早引き（子・満貫以上）」。レッスンから送るとき）
   */
  readonly variant?: string;
  /** チャレンジを 1 回でも終えたか（どのバリアントでも） */
  readonly attempted?: boolean;
  /**
   * 並べる一覧の対局の形式。三麻では級のピルを出さず（段級位は四麻だけ）、例示の
   * 手牌を三麻のものにする
   */
  readonly tableFormat?: TableFormat;
}) {
  const styles = useStyles();
  const colors = useColors();
  const t = useTranslations("practice");
  const tRanks = useTranslations("ranks");
  const tAll = useTranslations();
  const router = useRouter();
  const rank =
    tableFormat === "yonma" ? practiceMenuFromCatalog(slug)?.rank : undefined;
  const firstChapter = relatedChaptersForPractice(slug)[0];
  const visual = practiceCardVisual(slug, (key) => t(key), tableFormat);

  return (
    <Pressable
      onPress={() => router.push(practiceHref(slug, variant))}
      accessibilityRole="link"
      testID={`practice-card-${slug}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.header}>
        {/* 練習名の前に練習のアイコン（web と同じ。補助面の濃い緑で名前より一段控える） */}
        <View style={styles.titleRow}>
          <PracticeIcon
            menuType={practiceMenuBySlug(slug).menuType}
            size={20}
            color={colors.brandSubtleForeground}
          />
          <Text style={styles.title}>
            {practiceDisplayTitle(tAll, slug, variant)}
          </Text>
        </View>
        {/* アイコンとピルはどちらも押せるので、押し間違えない間隔（12px）を取る（web と同じ） */}
        <View style={styles.headerLinks}>
          {firstChapter !== undefined && (
            <Pressable
              onPress={() => router.push(chapterHref(firstChapter))}
              accessibilityRole="link"
              accessibilityLabel={t("learn")}
              hitSlop={6}
              style={({ pressed }) => [
                styles.learn,
                pressed && styles.learnPressed,
              ]}
            >
              <BookIcon size={16} color={colors.surface400} />
            </Pressable>
          )}
          {rank !== undefined && (
            <BeltPill
              slug={rank}
              label={tRanks(`names.${rank}`)}
              onPress={() => router.push(rankHref(rank))}
              accessibilityLabel={tRanks("pillLinkLabel", {
                rank: tRanks(`names.${rank}`),
              })}
            />
          )}
        </View>
      </View>
      {visual !== undefined && <PracticeCardVisual visual={visual} />}
      <View style={[styles.footer, attempted && styles.footerWithMark]}>
        {attempted && (
          <Chip
            tone="success"
            icon={
              <CheckIcon size={14} color={chipForeground("success", colors)} />
            }
          >
            {t("attempted")}
          </Chip>
        )}
        <View style={styles.footerEnd}>
          <Text style={styles.detail}>{t("detail")}</Text>
          <ChevronRightIcon size={16} color={colors.action} />
        </View>
      </View>
    </Pressable>
  );
}

const useStyles = themed((colors) => {
  const base = linkCardStyle(colors);
  return StyleSheet.create({
    card: base.card,
    pressed: base.pressed,
    header: base.header,
    headerLinks: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    learn: {
      width: 32,
      height: 32,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 9999,
      borderWidth: 1,
      borderColor: colors.panel,
    },
    learnPressed: {
      backgroundColor: colors.surface100,
    },
    titleRow: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    title: base.title,
    footer: base.footer,
    footerWithMark: {
      justifyContent: "space-between",
    },
    footerEnd: {
      flexDirection: "row",
      alignItems: "center",
    },
    detail: base.footerLabel,
  });
});
