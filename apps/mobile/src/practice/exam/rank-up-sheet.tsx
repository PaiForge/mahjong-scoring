import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import {
  RANK_SLUGS,
  highestRank,
  nextRank,
  rankTier,
  type RankSlug,
} from "@mahjong-scoring/features/ranks/registry";
import { rankHref } from "@mahjong-scoring/features/routes";

import { BottomSheet } from "../../components/bottom-sheet";
import { useLiveRegion } from "../../hooks/use-live-region";
import { useOpenFromModal } from "../../hooks/use-open-from-modal";
import { themed, useTheme } from "../../lib/use-theme";
import { BeltBadge } from "../../dojo/belt-badge";
import { BeltButton } from "../../dojo/belt-button";
import { beltCardFrame, beltStyle } from "../../dojo/belt-style";

/**
 * 昇級試験で付与された段級位を知らせるシート
 * 昇級シート
 *
 * 付与された段級位はサーバーの確定の応答で届き、合否の帯（手元の正解数で
 * すぐ出る）より遅れる。結果の中に箱として差し込むと、帯を読んでいる間に
 * 下の操作・広告・問題別の結果が押し下げられるので、結果の上に重ねる
 * シートで知らせる。閉じるまで残り、閉じたら同じ結果では出し直さない。
 *
 * web は結果の中のバナーのまま（`PromotionBanner`）で、ここだけ形が違う。
 * web の広い画面ではバナーが合否と並んで目に入り、モーダルにすると閉じる
 * 手間だけが増えるため、揃えない。
 *
 * 見出しは付与された中の最上位の帯色と言い方（昇級 / 昇段）で出し、行ごとの
 * 文はそれぞれの種別で出す。枠も面も帯色で、ブランドの緑で祝わない（緑が
 * 授与された級の色に見えるため）。その下に次の目標の級を掲げ、その級の画面
 * （前提のレッスンと試験の入口）へ送る。最上位の段級位なら、すべて取得済みと
 * 伝えるだけにする。
 *
 * 結果は全画面のモーダルの中なので、級の画面へは `useOpenFromModal` で
 * 結果を閉じてから積む。
 */
export function RankUpSheet({
  slugs,
}: {
  /** 今回の試験で付与された段級位（サーバーの判定）。空なら何も出さない */
  readonly slugs: readonly RankSlug[];
}) {
  const styles = useStyles();
  const theme = useTheme();
  const t = useTranslations("ranks");
  const tCommon = useTranslations("common");
  const tDojo = useTranslations("dojo");
  const openFromModal = useOpenFromModal();
  const [closed, setClosed] = useState(false);
  const awarded = highestRank(slugs)?.slug;
  // 見出しと行ごとの文。画面に出す文と読ませる文を同じ呼び出しから取る
  // ranks.promotion.title.kyu / ranks.promotion.title.dan
  const title =
    awarded === undefined
      ? undefined
      : t(`promotion.title.${rankTier(awarded)}`);
  const messages = slugs.map((slug) => ({
    slug,
    text: t(`promotion.message.${rankTier(slug)}`, {
      rank: t(`names.${slug}`),
    }),
  }));
  // シートが開いている間だけ読ませる（閉じた後に同じ結果で読み直さない）
  const liveRegion = useLiveRegion(
    title !== undefined && !closed
      ? [title, ...messages.map(({ text }) => text)].join("\n")
      : undefined,
  );
  if (awarded === undefined) return undefined;
  // 段級位は下から順に取得するので、付与された最上位までは取得済み。
  // その次が次の目標
  const next = nextRank(RANK_SLUGS.slice(0, RANK_SLUGS.indexOf(awarded) + 1));
  const belt = beltStyle(awarded, theme);
  const close = () => setClosed(true);

  return (
    <BottomSheet isOpen={!closed} onClose={close} closeLabel={tCommon("close")}>
      <View style={styles.body} testID="rank-up-sheet">
        <View style={styles.headline} {...liveRegion}>
          <BeltBadge slug={awarded} size="lg" />
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: belt.tintText }]}
          >
            {title}
          </Text>
          {messages.map(({ slug, text }) => (
            <Text key={slug} style={styles.message}>
              {text}
            </Text>
          ))}
        </View>
        {next !== undefined ? (
          <View
            style={[styles.next, beltCardFrame(next.slug, theme)]}
            testID="rank-up-next"
          >
            <Text style={styles.eyebrow}>{tDojo("nextRankTitle")}</Text>
            <View style={styles.nextHeading}>
              <BeltBadge slug={next.slug} />
              <Text style={styles.nextTitle}>
                {t("heading", {
                  rank: t(`names.${next.slug}`),
                  criterion: t(`criteria.${next.slug}`),
                })}
              </Text>
            </View>
            <BeltButton
              slug={next.slug}
              testID="rank-up-open-next"
              onPress={() => {
                close();
                openFromModal(rankHref(next.slug));
              }}
            >
              {t("promotion.openNext", { rank: t(`names.${next.slug}`) })}
            </BeltButton>
          </View>
        ) : (
          <Text style={styles.note}>{tDojo("comingSoon")}</Text>
        )}
      </View>
    </BottomSheet>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    body: {
      gap: 20,
    },
    headline: {
      alignItems: "center",
      gap: 8,
    },
    title: {
      fontSize: 20,
      fontWeight: "700",
      textAlign: "center",
      marginTop: 4,
    },
    message: {
      fontSize: 16,
      fontWeight: "500",
      color: colors.surface700,
      textAlign: "center",
    },
    next: {
      padding: 16,
      gap: 12,
    },
    eyebrow: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.surface500,
    },
    nextHeading: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    nextTitle: {
      flex: 1,
      minWidth: 0,
      fontSize: 16,
      fontWeight: "700",
      color: colors.foreground,
    },
    note: {
      fontSize: 15,
      lineHeight: 24,
      color: colors.surface600,
      textAlign: "center",
    },
  }),
);
