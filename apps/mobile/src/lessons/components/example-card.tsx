import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { HaiKindId } from "@mahjong-scoring/core";

import { radius } from "../../lib/theme";
import { themed } from "../../lib/use-theme";
import { lessonColumnColors } from "../lesson-colors";
import { LocaleHai } from "../../components/locale-hai";

/**
 * 例示カード（web の `ExampleCard` = 白背景・角丸・細枠）
 * 例示カード
 */
export function ExampleCard({
  children,
  gap = 12,
}: {
  readonly children: ReactNode;
  readonly gap?: number;
}) {
  const styles = useStyles();
  return <View style={[styles.card, { gap }]}>{children}</View>;
}

/** 注釈の意味づけと色（正しい結果 / 間違えやすく注意を促したい結果） */
type AnnotationTone = "result" | "caution";

const useAnnotationToneColors = themed(
  (colors, scheme): Readonly<Record<AnnotationTone, string>> => ({
    result: colors.foreground,
    caution: lessonColumnColors(scheme).accent,
  }),
);

/**
 * 手牌の符の例（牌の並び ＋ 説明 ＋ 結論）（web の `TehaiFuExample`）
 * 手牌符例
 */
export function TehaiFuExample({
  tiles,
  agariHai,
  rotatedIndex,
  label,
  annotation,
  annotationTone = "result",
}: {
  readonly tiles: readonly HaiKindId[];
  readonly agariHai?: HaiKindId;
  readonly rotatedIndex?: number;
  readonly label: string;
  readonly annotation?: string;
  readonly annotationTone?: AnnotationTone;
}) {
  const styles = useStyles();
  const annotationToneColors = useAnnotationToneColors();
  return (
    <View style={styles.example}>
      <View style={styles.tilesRow}>
        <View style={styles.tiles}>
          {tiles.map((tile, i) => (
            <LocaleHai key={i} hai={tile} rotated={i === rotatedIndex} />
          ))}
        </View>
        {agariHai !== undefined && (
          <>
            <Text style={styles.plus}>+</Text>
            <LocaleHai hai={agariHai} />
          </>
        )}
      </View>
      <View style={styles.texts}>
        <Text style={styles.label}>{label}</Text>
        {annotation !== undefined && (
          <Text
            style={[
              styles.annotation,
              { color: annotationToneColors[annotationTone] },
            ]}
          >
            {annotation}
          </Text>
        )}
      </View>
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    card: {
      borderWidth: 1,
      borderColor: colors.panel,
      borderRadius: radius.panel,
      backgroundColor: colors.card,
      padding: 20,
    },
    example: {
      gap: 8,
    },
    tilesRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    tiles: {
      flexDirection: "row",
      alignItems: "flex-end",
      gap: 2,
    },
    plus: {
      fontSize: 12,
      color: colors.surface400,
    },
    texts: {
      flexDirection: "row",
      flexWrap: "wrap",
      columnGap: 8,
      rowGap: 2,
    },
    label: {
      fontSize: 14,
      color: colors.surface600,
    },
    annotation: {
      fontSize: 14,
      fontWeight: "600",
    },
  }),
);
