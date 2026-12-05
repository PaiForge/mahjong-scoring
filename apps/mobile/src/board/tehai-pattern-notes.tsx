import { StyleSheet, Text, View } from "react-native";
import type { ScoreQuestion, TenpaiScoreQuestion } from "@mahjong-scoring/core";
import {
  useAgariTehaiPatternNotes,
  useTenpaiTehaiPatternNotes,
  type TehaiPatternNotesModel,
} from "@mahjong-scoring/features/board/use-tehai-pattern-notes";

import { LocaleHai } from "../components/locale-hai";
import { borderWidth, colors, radius } from "../lib/theme";

/**
 * 手牌パターンの注意書きの囲み（web の `TehaiPatternNotes`）
 *
 * 点数を間違えやすい形に当たる問題で、形の名前と短い説明を答え合わせに添える。
 * 当たらない問題では何も描かない。正誤で出し分けず、回答中は置かない（理由は
 * web と同じ: 問題の性質であって誤答の原因ではなく、回答中に出すと答えを割る）。
 *
 * 囲みは琥珀色（web の `HighlightPanel` と同じ色）。待ちの間で割れるパターンは、
 * 役が付く待ちと付かない待ちを牌と一言の行で並べる。
 */
function TehaiPatternNotes({ title, notes }: TehaiPatternNotesModel) {
  if (notes.length === 0) return undefined;

  return (
    <View style={styles.panel} testID="tehai-pattern-notes">
      <Text style={styles.title}>{title}</Text>
      {notes.map((note) => (
        <View
          key={note.key}
          style={styles.note}
          // 例: tehai-pattern-note-kata-agari / tehai-pattern-note-ron-minkou
          testID={`tehai-pattern-note-${note.key}`}
        >
          <Text style={styles.name}>{note.name}</Text>
          <Text style={styles.summary}>{note.summary}</Text>
          {note.rows.map((row) => (
            <View key={row.id} style={styles.row}>
              <View style={styles.tiles} pointerEvents="none">
                {row.hais.map((hai) => (
                  <LocaleHai key={hai} hai={hai} size="sm" />
                ))}
              </View>
              {row.agariLabel !== undefined && (
                <Text style={styles.agariLabel}>{row.agariLabel}</Text>
              )}
              <Text style={styles.rowLabel}>{row.label}</Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/**
 * 和了形の出題の注意書き（web の `AgariTehaiPatternNotes`）
 *
 * 面子分解のリンクと答え合わせの表の間に置く。
 */
export function AgariTehaiPatternNotes({
  question,
}: {
  readonly question: Readonly<ScoreQuestion>;
}) {
  return <TehaiPatternNotes {...useAgariTehaiPatternNotes(question)} />;
}

/**
 * 聴牌形の出題の注意書き（web の `TenpaiTehaiPatternNotes`）
 *
 * 待ちの間で割れるパターンだけを、待ち牌の答え合わせと待ちごとの点数のタブの間に出す。
 */
export function TenpaiTehaiPatternNotes({
  question,
}: {
  readonly question: Readonly<TenpaiScoreQuestion>;
}) {
  return <TehaiPatternNotes {...useTenpaiTehaiPatternNotes(question)} />;
}

const styles = StyleSheet.create({
  panel: {
    gap: 12,
    borderWidth: borderWidth.panel,
    borderColor: colors.amber300,
    borderRadius: radius.panel,
    backgroundColor: colors.amber50,
    padding: 16,
  },
  title: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.surface900,
  },
  note: {
    gap: 4,
  },
  name: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.surface900,
  },
  summary: {
    fontSize: 15,
    lineHeight: 24,
    color: colors.surface700,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 8,
    rowGap: 4,
    paddingTop: 4,
  },
  tiles: {
    flexDirection: "row",
    alignItems: "flex-end",
  },
  agariLabel: {
    fontSize: 15,
    color: colors.surface500,
  },
  rowLabel: {
    fontSize: 15,
    color: colors.surface700,
  },
});
