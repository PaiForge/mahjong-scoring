import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import {
  useRelatedPracticeLinks,
  type RelatedPracticeSource,
} from "@mahjong-scoring/features/practice/use-related-practice-links";
import { Divider } from "../components/divider";
import { ChevronRightIcon } from "../components/icons/icons";
import { LocaleHai } from "../components/locale-hai";
import { PressableSurface } from "../components/pressable-surface";
import { panelFrameStyle } from "../lib/panel-styles";
import { themed, useColors } from "../lib/use-theme";
import { TehaiHand } from "./tehai-hand";
import { hiddenFromAccessibility } from "../lib/accessibility-hidden";

/**
 * 注意書きの「次に解く」（関連問題のカード。web の `RelatedPracticeLinks`）
 *
 * 形の説明の下に区切り線と小見出しを挟み、同じ聴牌形から作った問題をカードで
 * 並べる。カードは行き先の盤面を麻雀卓の色（`table`）の上に小さく描き、その下に何を解くかと
 * 行き先の練習の名前を置く。1 問だけ解くカードは手牌と和了牌（ツモ・ロンの印付き）、
 * まとめて解くカードは和了牌を持たない 13 枚と待ちの並びで、押す前に違いが絵で
 * 分かる（文字だけでは白が空の枠に見え、別の練習へ移ることも伝わらない）。盤面は
 * 飾りなので読み上げない。
 *
 * 練習を置き換えて進む。同じストアを読む過去の盤面をスタックに重ねない。
 */
export function RelatedPracticeLinks({
  source,
}: {
  readonly source: RelatedPracticeSource;
}) {
  const styles = useStyles();
  const model = useRelatedPracticeLinks(source);
  const router = useRouter();
  const tenpai = model.tenpai;
  if (model.agari.length === 0 && !tenpai) return undefined;
  return (
    <View style={styles.root}>
      <Divider />
      <Text style={styles.heading} accessibilityRole="header">
        {model.heading}
      </Text>
      {model.agari.map((card) => (
        <RelatedPracticeCard
          key={card.href}
          label={card.label}
          practiceName={card.practiceName}
          onPress={() => router.replace(card.href)}
          board={
            <TehaiHand
              tehai={card.tehai}
              agariHai={card.hai}
              agariLabel={card.agariLabel}
            />
          }
        />
      ))}
      {tenpai && (
        <RelatedPracticeCard
          label={tenpai.label}
          practiceName={tenpai.practiceName}
          onPress={() => router.replace(tenpai.href)}
          board={
            <>
              <TehaiHand tehai={tenpai.tehai} />
              <View style={styles.waits}>
                <Text style={styles.waitsLabel}>{tenpai.waitsLabel}</Text>
                {/* 手牌は幅に合わせて縮むので、待ちは一段小さく置く */}
                {tenpai.waits.map((hai) => (
                  <LocaleHai key={hai} hai={hai} size="xs" />
                ))}
              </View>
            </>
          }
        />
      )}
    </View>
  );
}

/** 盤面・何を解くか・行き先の練習の名前を持つ、押せるカード 1 枚 */
function RelatedPracticeCard({
  label,
  practiceName,
  onPress,
  board,
}: {
  readonly label: string;
  readonly practiceName: string;
  readonly onPress: () => void;
  readonly board: ReactNode;
}) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <PressableSurface
      onPress={onPress}
      accessibilityLabel={`${label} ${practiceName}`}
      style={styles.frame}
      pressedStyle={styles.pressed}
    >
      <View
        style={styles.board}
        pointerEvents="none"
        {...hiddenFromAccessibility()}
      >
        {board}
      </View>
      <View style={styles.footer}>
        <View style={styles.texts}>
          <Text style={styles.label}>{label}</Text>
          <Text style={styles.practiceName}>{practiceName}</Text>
        </View>
        <ChevronRightIcon size={16} color={colors.surface400} />
      </View>
    </PressableSurface>
  );
}

// 盤面の地は卓の色（table）。卓の上の名札は白の半透明のまま
const useStyles = themed((colors) =>
  StyleSheet.create({
    frame: panelFrameStyle(colors),
    root: { gap: 12 },
    heading: { fontSize: 15, fontWeight: "700", color: colors.surface900 },
    board: {
      gap: 8,
      backgroundColor: colors.table,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    waits: { flexDirection: "row", alignItems: "center", gap: 4 },
    waitsLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: "rgba(255, 255, 255, 0.7)",
      marginRight: 4,
    },
    footer: {
      minHeight: 44,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    texts: { flex: 1, gap: 2 },
    label: { fontSize: 15, fontWeight: "700", color: colors.surface900 },
    practiceName: { fontSize: 13, color: colors.surface500 },
    pressed: { backgroundColor: colors.surface50 },
  }),
);
