import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslations } from "use-intl";
import { HaiKind, type TableFormat } from "@mahjong-scoring/core";
import {
  DEMO_MENTSU_HAND,
  DEMO_SANMA_HAND,
} from "@mahjong-scoring/features/board/demo-score-question";
import { splitAgariHai } from "@mahjong-scoring/features/board/agari-hai";
import {
  AGARI_SCORE_PRACTICE_HREF,
  TENPAI_SCORE_PRACTICE_HREF,
} from "@mahjong-scoring/features/routes";

import { TehaiHand } from "../../board/tehai-hand";
import { PracticeEntryQuota } from "../quota/practice-entry-quota";
import { ChevronRightIcon } from "../../components/icons/icons";
import { panelFrameStyle } from "../../lib/panel-styles";
import { radius } from "../../lib/theme";
import { themed, useColors } from "../../lib/use-theme";
import { LocaleHai } from "../../components/locale-hai";
import { hiddenFromAccessibility } from "../../lib/accessibility-hidden";

/** 三筒で和了するデモから 1 枚抜いた、三筒・六筒待ちの聴牌形（web と同じ） */
const TENPAI_TILES = splitAgariHai(
  DEMO_MENTSU_HAND.closed,
  DEMO_MENTSU_HAND.agariHai,
).closedTiles;

/** 聴牌形の点数計算のプレビューで並べる待ち牌 */
const WAIT_TILES = [HaiKind.PinZu3, HaiKind.PinZu6] as const;

/**
 * 実戦練習のカード（web の `AgariScorePracticeBanner` / `TenpaiScorePracticeBanner`）
 * 実戦練習カード
 *
 * 終わりのない訓練（和了形の点数計算・聴牌形の点数計算）の入口。卓と同じ面（`table`）に出題の
 * 縮図（和了形と「何点？」/ 聴牌形と待ちごとのロン・ツモ）を描き、上に練習名、
 * 下に説明を添える。押すと説明画面へ移動するだけで練習は始まらないので、練習
 * カードと同じ細枠で影を持たない（web と同じ）。
 *
 * カードの下に今日の利用枠（{@link PracticeEntryQuota}）を出す（web と同じ）。
 * 回数制限が掛かるのは iOS で Pro を販売中のときだけで、それ以外は何も出さない。
 * 利用枠はカードの外に置く — ゲストの「ログインすると…」は押せる文字なので、
 * カード全体の当たり判定の中に入れない。
 */
export function PracticalPracticeCard({
  menu,
  onOpen,
  tableFormat = "yonma",
}: {
  readonly menu: "agari-score" | "tenpai-score";
  /**
   * 三麻のモードの画面に出すときは `"sanma"`（牌姿と説明が三麻になる）。
   * 聴牌形は三麻に対応していないので、和了形にだけ渡す
   */
  readonly tableFormat?: TableFormat;
  /**
   * 説明画面へ移る方法。既定は `router.push`。モーダルの中（本日の問題）から
   * 開くときは、上のモーダルを閉じてから積む `useOpenFromModal` を渡す
   */
  readonly onOpen?: (href: string) => void;
}) {
  const styles = useStyles();
  const colors = useColors();
  const t = useTranslations("practice");
  const router = useRouter();
  const open = onOpen ?? ((target: string) => router.push(target));
  const isScore = menu === "agari-score";
  const key = isScore ? "agariScoreBanner" : "tenpaiScoreBanner";
  const href = isScore ? AGARI_SCORE_PRACTICE_HREF : TENPAI_SCORE_PRACTICE_HREF;
  const title = t(`${key}.title`);
  const isSanma = isScore && tableFormat === "sanma";
  const scoreHand = isSanma ? DEMO_SANMA_HAND : DEMO_MENTSU_HAND;

  return (
    <View style={styles.entry}>
      <Pressable
        onPress={() => open(href)}
        accessibilityRole="link"
        accessibilityLabel={title}
        testID={`practical-practice-card-${menu}`}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      >
        {/* 題名を帯の上に置き、大きさも練習カード（PracticeCard）にそろえる（web と同じ） */}
        <Text style={styles.title}>{title}</Text>
        <View style={styles.preview} {...hiddenFromAccessibility()}>
          <TehaiHand
            tehai={{
              closed: isScore ? scoreHand.closed : TENPAI_TILES,
              exposed: [],
            }}
            agariHai={isScore ? scoreHand.agariHai : undefined}
            agariLabel={isScore ? t("preview.tsumo") : undefined}
          />
          {isScore ? (
            <Text style={styles.previewText}>{t("preview.score")}</Text>
          ) : (
            <View style={styles.waits}>
              {WAIT_TILES.map((tile) => (
                <View key={tile} style={styles.wait}>
                  <LocaleHai hai={tile} size="sm" alt="" />
                  <Text style={styles.waitText}>
                    {t("preview.ron")}
                    {"\n"}
                    {t("preview.tsumoScore")}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
        <Text style={styles.description}>
          {t(
            isSanma
              ? "agariScoreBanner.sanmaDescription"
              : `${key}.description`,
          )}
        </Text>
        <View style={styles.footer}>
          <Text style={styles.detail}>{t("detail")}</Text>
          <ChevronRightIcon size={16} color={colors.action} />
        </View>
      </Pressable>
      <PracticeEntryQuota menu={menu} />
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    // 2 列の一覧で行の高さまで伸ばし、「詳しく」を下端に寄せる（`linkCardStyle` と同じ）
    entry: {
      flexGrow: 1,
      gap: 8,
    },
    card: {
      ...panelFrameStyle(colors),
      flexGrow: 1,
      padding: 20,
      gap: 16,
    },
    pressed: {
      backgroundColor: colors.surface50,
    },
    preview: {
      minHeight: 160,
      overflow: "hidden",
      borderRadius: radius.lg,
      backgroundColor: colors.table,
      padding: 12,
      justifyContent: "center",
      gap: 16,
    },
    previewText: {
      textAlign: "center",
      fontSize: 14,
      fontWeight: "700",
      color: colors.white,
    },
    waits: {
      flexDirection: "row",
      justifyContent: "center",
      gap: 20,
    },
    wait: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    waitText: {
      fontSize: 12,
      fontWeight: "700",
      lineHeight: 24,
      color: colors.white,
    },
    title: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.surface900,
    },
    description: {
      fontSize: 15,
      lineHeight: 24,
      color: colors.surface500,
    },
    footer: {
      marginTop: "auto",
      flexDirection: "row",
      justifyContent: "flex-end",
      alignItems: "center",
    },
    detail: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.action,
    },
  }),
);
