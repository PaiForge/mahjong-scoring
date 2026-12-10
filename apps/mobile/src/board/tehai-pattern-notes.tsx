import { RelatedPracticeLinks } from "./related-practice-links";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type {
  AgariTehaiPatternQuestion,
  TenpaiScoreQuestion,
} from "@mahjong-scoring/core";
import {
  restoreAgariTehaiPatternQuestion,
  type ScoreQuestionResult,
} from "@mahjong-scoring/features/results/score-question-result";
import {
  useAgariTehaiPatternNotes,
  useTenpaiTehaiPatternNotes,
  type TehaiPatternNotesModel,
} from "@mahjong-scoring/features/board/use-tehai-pattern-notes";

import { ChevronDownIcon } from "../components/icons/icons";
import { LocaleHai } from "../components/locale-hai";
import { TermText } from "../lessons/components/term-text";
import { TermSheetProvider } from "../reference/term-sheet";
import { colors, radius } from "../lib/theme";

/**
 * 手牌パターンの注意書き（web の `TehaiPatternNotes`）
 *
 * 点数を間違えやすい形に当たる問題で、形の名前と短い説明を答え合わせに添える。
 * 当たらない問題では何も描かない。正誤で出し分けず、回答中は置かない（理由は
 * web と同じ: 問題の性質であって誤答の原因ではなく、回答中に出すと答えを割る）。
 *
 * 答え合わせの末尾に 1 行の入口（見出しと形の名前）だけを置き、既定で閉じる。
 * 開いた囲みを上のほうに置くと、正誤と点数より先に画面を占める。入口は内訳の
 * パネル（`BreakdownPanel`）と同じ押せる行の定石で、開くと矢印が上を向く。
 * 問題が変わると閉じた状態に戻る（開いた問題を覚え、同じ問題のあいだだけ開く）。
 *
 * 開いた中身は内訳のパネルと同じ面（枠なしの淡い灰）に載せる。琥珀色の囲みには
 * しない — 補足であって、翻数・符・点数の表より目立つと、それらより重要な情報に見える。
 * 待ちの間で割れるパターンは、役が付く待ちと付かない待ちを牌と一言の行で並べる。
 *
 * 説明文の語（明刻・平和・待ち等）は押すと用語のシートを開く。注意書きを置くのは
 * 全画面のモーダル（解答中・結果）の中で、ルートの用語シートはその上に出せないので、
 * 開いた面を自分の `TermSheetProvider` で包む。用語の画面へ進む導線は外す
 * （盤面を離れさせない）。
 */
function TehaiPatternNotes({
  title,
  notes,
  question,
  flush = false,
  children,
}: TehaiPatternNotesModel & {
  /** 開閉を結び付ける問題。別の問題に変わると閉じる */
  readonly question: object;
  readonly children?: ReactNode;
  /** 左右の余白を持たない（枠の無い並び = 結果の問題別一覧に置くとき） */
  readonly flush?: boolean;
}) {
  const [openedFor, setOpenedFor] = useState<object>();
  if (notes.length === 0) return undefined;
  const isOpen = openedFor === question;
  // 形が 1 つなら入口の行が名前を言っているので、面の中では繰り返さない。
  // 複数のときは、どの説明がどの形のものかを分ける小見出しとして要る
  const showsNames = notes.length > 1;

  return (
    <View style={flush ? undefined : styles.root}>
      <Pressable
        onPress={() => {
          setOpenedFor(isOpen ? undefined : question);
        }}
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        testID="tehai-pattern-notes"
        style={({ pressed }) => [styles.trigger, pressed && styles.pressed]}
      >
        <View style={styles.triggerText}>
          <Text style={styles.triggerLabel}>{title}</Text>
          {notes.map((note) => (
            <Text key={note.key} style={styles.triggerName}>
              {note.name}
            </Text>
          ))}
        </View>
        <View style={isOpen && styles.chevronOpen}>
          <ChevronDownIcon size={18} color={colors.surface400} />
        </View>
      </Pressable>
      {isOpen && (
        <TermSheetProvider linksOut={false}>
          <View style={styles.panel} testID="tehai-pattern-notes-panel">
            {notes.map((note) => (
              <View
                key={note.key}
                style={styles.note}
                // 例: tehai-pattern-note-kata-agari / tehai-pattern-note-ron-minkou
                testID={`tehai-pattern-note-${note.key}`}
              >
                {showsNames && <Text style={styles.name}>{note.name}</Text>}
                <Text style={styles.summary}>
                  <TermText>{note.summary}</TermText>
                </Text>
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
            {children}
          </View>
        </TermSheetProvider>
      )}
    </View>
  );
}

/**
 * 和了形の出題の注意書き（web の `AgariTehaiPatternNotes`）
 *
 * 答え合わせの表の下（答え合わせの末尾）に置く。
 */
export function AgariTehaiPatternNotes({
  question,
  flush,
}: {
  readonly question: Readonly<AgariTehaiPatternQuestion>;
  readonly flush?: boolean;
}) {
  return (
    <TehaiPatternNotes
      {...useAgariTehaiPatternNotes(question)}
      question={question}
      flush={flush}
    >
      <RelatedPracticeLinks source={{ kind: "agari", question }} />
    </TehaiPatternNotes>
  );
}

/**
 * チャレンジの結果の振り返り（問題別一覧）に置く注意書き（web の `ScoreResultTehaiPatternNotes`）
 *
 * 保存された結果から判定に要る項目を復元して、和了形と同じ注意書きを出す。出題を
 * 持たない結果（点数表早引き）では何も描かない。復元は結果ごとに一度だけ行う —
 * 描画のたびに作り直すと、開閉を結び付けている問題が毎回別物になって開けない。
 */
export function ScoreResultTehaiPatternNotes({
  result,
}: {
  readonly result: ScoreQuestionResult;
}) {
  const question = useMemo(
    () => restoreAgariTehaiPatternQuestion(result),
    [result],
  );
  if (question === undefined) return undefined;
  return <AgariTehaiPatternNotes question={question} flush />;
}

/**
 * 聴牌形の出題の注意書き（web の `TenpaiTehaiPatternNotes`）
 *
 * 待ちの間で割れるパターンだけを、待ちごとの点数の答え合わせの下（末尾）に出す。
 */
export function TenpaiTehaiPatternNotes({
  question,
}: {
  readonly question: Readonly<TenpaiScoreQuestion>;
}) {
  return (
    <TehaiPatternNotes
      {...useTenpaiTehaiPatternNotes(question)}
      question={question}
    >
      <RelatedPracticeLinks source={{ kind: "tenpai", question }} />
    </TehaiPatternNotes>
  );
}

const styles = StyleSheet.create({
  // 左右の余白は答え合わせの表の枠の内側と同じ。入口の文字の頭を、枠の中の
  // 「内訳を確認」と揃える
  root: {
    paddingHorizontal: 16,
  },
  panel: {
    gap: 12,
    borderRadius: radius.panel,
    backgroundColor: colors.surface50,
    padding: 12,
    marginBottom: 4,
  },
  trigger: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    borderRadius: radius.md,
    paddingVertical: 4,
  },
  pressed: {
    backgroundColor: colors.surface100,
  },
  triggerText: {
    flex: 1,
    gap: 2,
  },
  triggerLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.surface700,
  },
  triggerName: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.surface900,
  },
  chevronOpen: {
    transform: [{ rotate: "180deg" }],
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
