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

import { Chip } from "../components/chip";
import { Divider } from "../components/divider";
import { ChevronDownIcon } from "../components/icons/icons";
import { LocaleHai } from "../components/locale-hai";
import { TermText } from "../lessons/components/term-text";
import { TehaiPatternGuideLink } from "../lessons/patterns/tehai-pattern-guide-link";
import { TermSheetProvider } from "../reference/term-sheet";
import { panelFrameStyle } from "../lib/panel-styles";
import { radius } from "../lib/theme";
import { themed, useColors } from "../lib/use-theme";

/**
 * 注意書きの置き方
 *
 * - `plain`: 枠も区切り線も持たない（入口の行だけ）
 * - `divided`: 答え合わせの一覧の枠の中、最後の行の下に区切り線を挟んで置く
 * - `framed`: 自分で一覧と同じ枠を持つ（枠の無い所に置くとき）
 *
 * どれも当たらない問題では何も描かない（線や枠だけが残らない）。
 */
export type TehaiPatternNotesPlacement = "plain" | "divided" | "framed";

/**
 * 手牌パターンの注意書き（web の `TehaiPatternNotes`）
 *
 * 点数を間違えやすい形に当たる問題で、形の名前と短い説明を答え合わせに添える。
 * 当たらない問題では何も描かない。正誤で出し分けず、回答中は置かない（理由は
 * web と同じ: 問題の性質であって誤答の原因ではなく、回答中に出すと答えを割る）。
 *
 * 答え合わせの末尾に 1 行の入口（見出しと形の名前）だけを置き、既定で閉じる。
 * 答え合わせの一覧の枠があるときはその枠の中、最後の行の下に区切り線を挟んで置く
 * （`placement="divided"`。`ResultDisplay` の `notes`）。枠の外に枠なしの 1 行で置くと、
 * 一覧から外れた地の文に見えて目に留まらない。枠の無い所（聴牌形の結果）では
 * 自分で枠を持つ（`"framed"`）。形の名前は淡い緑のチップにし、閉じたままでも
 * 注意点のある問題だと分かるようにする。
 * 開いた囲みを上のほうに置くと、正誤と点数より先に画面を占める。入口は内訳の
 * パネル（`BreakdownPanel`）と同じ押せる行の定石で、開くと矢印が上を向く。
 * 問題が変わると閉じた状態に戻る（開いた問題を覚え、同じ問題のあいだだけ開く）。
 *
 * 開いた中身は内訳のパネルと同じ面（枠なしの淡い灰）に載せ、形の説明と「次に解く」
 * （関連問題のカード。`RelatedPracticeLinks`）の 2 段を区切り線で分ける。琥珀色の囲みには
 * しない — 補足であって、翻数・符・点数の表より目立つと、それらより重要な情報に見える。
 * 待ちの間で割れるパターンは、役が付く待ちと付かない待ちを牌と一言の行で並べる。
 *
 * 説明文の語（明刻・平和・待ち等）は押すと用語のシートを開く。注意書きを置くのは
 * 全画面のモーダル（解答中・結果）の中で、ルートの用語リンクが開く用語の画面は
 * その上に出せないので、開いた面を `TermSheetProvider`（その場のシートで語の意味だけを
 * 見せる）で包む。用語の画面へ進む導線は置かない（盤面を離れさせない）。
 *
 * 解説を持つ形（features の `TEHAI_PATTERN_GUIDES`）には、説明の下に「この形の解説を
 * 読む」を添える（`TehaiPatternGuideLink`。web と同じく開いた面の中に置き、入口の
 * 行からは直接送らない）。押すと解説の要点（定義と表）をその場のシートで見せ、全文の
 * 画面へはそのシートの中から進む（盤面を離れるのは自分で選んだときだけ）。
 */
function TehaiPatternNotes({
  title,
  notes,
  question,
  flush = false,
  placement = "plain",
  children,
}: TehaiPatternNotesModel & {
  /** 開閉を結び付ける問題。別の問題に変わると閉じる */
  readonly question: object;
  readonly children?: ReactNode;
  /** 左右の余白を持たない（枠の無い並び = 結果の問題別一覧に置くとき） */
  readonly flush?: boolean;
  readonly placement?: TehaiPatternNotesPlacement;
}) {
  const [openedFor, setOpenedFor] = useState<object>();
  const styles = useStyles();
  const colors = useColors();
  if (notes.length === 0) return undefined;
  const isOpen = openedFor === question;
  // 形が 1 つなら入口の行が名前を言っているので、面の中では繰り返さない。
  // 複数のときは、どの説明がどの形のものかを分ける小見出しとして要る
  const showsNames = notes.length > 1;

  const body = (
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
            <Chip key={note.key} tone="primary">
              {note.name}
            </Chip>
          ))}
        </View>
        <View style={isOpen && styles.chevronOpen}>
          <ChevronDownIcon size={18} color={colors.surface400} />
        </View>
      </Pressable>
      {isOpen && (
        <TermSheetProvider>
          <View
            style={[styles.panel, placement !== "plain" && styles.panelInFrame]}
            testID="tehai-pattern-notes-panel"
          >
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
                <TehaiPatternGuideLink patternKey={note.key} />
              </View>
            ))}
            {children}
          </View>
        </TermSheetProvider>
      )}
    </View>
  );
  if (placement === "divided") {
    return (
      <View>
        <Divider tone="row" />
        {body}
      </View>
    );
  }
  return placement === "framed" ? (
    <View style={styles.frame}>{body}</View>
  ) : (
    body
  );
}

/**
 * 和了形の出題の注意書き（web の `AgariTehaiPatternNotes`）
 *
 * 答え合わせの一覧の枠の中、最後の行の下に置く（`ResultDisplay` の `notes` に
 * `placement="divided"` で渡す）。
 */
export function AgariTehaiPatternNotes({
  question,
  flush,
  placement,
}: {
  readonly question: Readonly<AgariTehaiPatternQuestion>;
  readonly flush?: boolean;
  readonly placement?: TehaiPatternNotesPlacement;
}) {
  return (
    <TehaiPatternNotes
      {...useAgariTehaiPatternNotes(question)}
      question={question}
      flush={flush}
      placement={placement}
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
  placement,
}: {
  readonly question: Readonly<TenpaiScoreQuestion>;
  readonly placement?: TehaiPatternNotesPlacement;
}) {
  return (
    <TehaiPatternNotes
      {...useTenpaiTehaiPatternNotes(question)}
      question={question}
      placement={placement}
    >
      <RelatedPracticeLinks source={{ kind: "tenpai", question }} />
    </TehaiPatternNotes>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    frame: panelFrameStyle(colors),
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
    // 枠の中では、開いた面の下に一覧の行と同じだけの余白を取る
    panelInFrame: {
      marginBottom: 16,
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
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      columnGap: 8,
      rowGap: 4,
    },
    triggerLabel: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.surface700,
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
  }),
);
