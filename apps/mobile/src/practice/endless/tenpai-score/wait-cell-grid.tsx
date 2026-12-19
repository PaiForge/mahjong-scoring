import { Fragment, type ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import { useTranslations } from "use-intl";
import type {
  MachiCellAnswer,
  TenpaiScoreQuestion,
} from "@mahjong-scoring/core";
import { haiIdToMpsz } from "@mahjong-scoring/core";
import {
  cellKeyOf,
  type MachiCellRef,
} from "@mahjong-scoring/features/practice/tenpai-score/cell-ref";
import {
  buildWaitCellRuns,
  waitCellStateOf,
  type WaitCellRun,
  type WaitCellState,
} from "@mahjong-scoring/features/practice/tenpai-score/wait-cell-runs";

import { InsetRing } from "../../../components/inset-ring";
import { PressableSurface } from "../../../components/pressable-surface";
import { borderWidth, radius, withAlpha } from "../../../lib/theme";
import { themed, useColors } from "../../../lib/use-theme";
import { LocaleHai } from "../../../components/locale-hai";

/** マス 1 つの高さ（px）。回答の文字が 3 行まで収まる高さ */
const ROW_HEIGHT = 64;
/** 行の間隔（px） */
const ROW_GAP = 8;
/** 待ち牌の列の幅（web の `w-14`） */
const WAIT_COLUMN_WIDTH = 56;

/** 琥珀の破線（web の `amber-400` / `amber-300`。テーマのトークンに無い段） */
const AMBER_400 = "#fbbf24";
const AMBER_300 = "#fcd34d";

/**
 * マスの枠・背景・押している間の塗り・文字の色（web の `CELL_CLASSES`）
 *
 * 回答済みが墨（決めた面。答え合わせ前なので正解の緑にしない）、回答中が琥珀（今触っている面。枠の内側に
 * `InsetRing` を足して 2px で囲む）。同じ列の未回答は琥珀の破線で「回答中に
 * 加われる」ことを示し、他の列の未回答は灰の破線。
 *
 * 回答済みの枠は選択中の線の色（selectedRing。ダークの selected は地との差が小さい）。
 * 琥珀の淡い面はダークで amber-950（加われるマスは 40%。web の `dark:bg-amber-950` /
 * `dark:bg-amber-950/40`）にし、文字は反転した surface で読ませる。琥珀の線はどちらの
 * 外観でも同じ。押している間の塗りは web に無い（hover）ので、ダークは同じ色相で
 * 一段明るい段（amber-900）にする。
 */
const useCellStyles = themed((colors, scheme) => {
  const dark = scheme === "dark";
  const face: Readonly<Record<WaitCellState, ViewStyle>> = {
    answered: {
      borderColor: colors.selectedRing,
      backgroundColor: colors.selectedSubtle,
    },
    answering: {
      borderColor: colors.amber500,
      backgroundColor: dark ? colors.amber950 : colors.amber50,
    },
    joinable: {
      borderColor: AMBER_400,
      borderStyle: "dashed",
      backgroundColor: withAlpha(dark ? colors.amber950 : colors.amber50, 0.4),
    },
    unanswered: {
      borderColor: colors.surface300,
      borderStyle: "dashed",
      backgroundColor: colors.surface50,
    },
  };
  /** 押している間の塗り（web の hover。状態の色相のまま一段濃くする） */
  const pressed: Readonly<Record<WaitCellState, ViewStyle>> = {
    answered: { backgroundColor: colors.surface200 },
    answering: { backgroundColor: dark ? colors.amber900 : colors.amber100 },
    joinable: { backgroundColor: dark ? colors.amber950 : colors.amber50 },
    unanswered: { backgroundColor: colors.surface100 },
  };
  const text: Readonly<Record<WaitCellState, string>> = {
    answered: colors.surface900,
    answering: colors.surface900,
    joinable: colors.surface700,
    unanswered: colors.surface400,
  };
  return { face, pressed, text };
});

/** n 行ぶんの高さ（行の間隔を含む） */
function spanHeight(rows: number): number {
  return rows * ROW_HEIGHT + (rows - 1) * ROW_GAP;
}

interface WaitCellGridProps {
  readonly question: TenpaiScoreQuestion;
  /** マスごとの回答（キーは `cellKeyOf`） */
  readonly cellAnswers: Readonly<Record<string, MachiCellAnswer>>;
  readonly selectedCells: readonly MachiCellRef[];
  /** 回答を 1 行にする（親ツモの「オール」など表示の都合は呼び出し側が持つ） */
  readonly formatAnswer: (answer: MachiCellAnswer, isTsumo: boolean) => string;
  readonly onToggleCell: (cell: MachiCellRef) => void;
}

/**
 * 待ち × ツモ/ロン のマスの表（web の `WaitCellGrid`）
 * 待ちマス表
 *
 * 行が待ち牌、列が和了方法。マスを押すと選択に入り、回答欄で入れた点数が
 * 選択中のマスすべてに当てはまる。同じ列で縦に隣り合う選択中のマスは
 * 1 つのマスにつなげて「まとめて回答中」を 1 つだけ出し、当てはめた後も
 * 縦に隣り合って回答が同じマスは 1 つの塊にする（理由は web の TSDoc）。
 *
 * web は表の `rowSpan` で塊をつなぐ。React Native には表が無いので、列ごとに
 * 縦に積み、塊は行の高さの合計の面として描く（行の高さを固定して列を揃える）。
 */
export function WaitCellGrid({
  question,
  cellAnswers,
  selectedCells,
  formatAnswer,
  onToggleCell,
}: WaitCellGridProps) {
  const t = useTranslations("tenpaiScore.cells");
  const styles = useStyles();
  const cellStyles = useCellStyles();
  const colors = useColors();
  // 選択中のマスは同じ列に限られる（ストアが保証する）ので先頭で列が決まる
  const selectedIsTsumo = selectedCells[0]?.isTsumo;

  const {
    runAt: runs,
    absorbed,
    selectedKeys,
  } = buildWaitCellRuns(question, cellAnswers, selectedCells);

  /** 塊の文字。全マスの回答が同じならその回答、そうでなければ「まとめて回答中」 */
  const runLabel = (run: WaitCellRun) =>
    run.answer
      ? formatAnswer(run.answer, run.cells[0].isTsumo)
      : t("answeringTogether");

  const cellFace = (
    state: WaitCellState,
    label: string,
    height: number,
    onPress: () => void,
    selected: boolean,
  ) => (
    <PressableSurface
      onPress={onPress}
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={[styles.cell, cellStyles.face[state], { height }]}
      pressedStyle={cellStyles.pressed[state]}
    >
      {state === "answering" && (
        <InsetRing color={colors.amber500} borderRadius={radius.lg} />
      )}
      <Text
        style={[styles.cellText, { color: cellStyles.text[state] }]}
        numberOfLines={3}
        adjustsFontSizeToFit
      >
        {label}
      </Text>
    </PressableSurface>
  );

  const renderRun = (run: WaitCellRun): ReactNode => {
    const label = runLabel(run);
    const height = spanHeight(run.cells.length);
    if (run.group !== "answering") {
      return cellFace(
        "answered",
        label,
        height,
        () => {
          for (const member of run.cells) onToggleCell(member);
        },
        false,
      );
    }
    // 見た目は 1 枚のマス、押す単位は行。行ごとの押せる面は透明で積み、
    // 文字は面の上に重ねる（行の区切りの破線が文字を横切らないよう、文字の
    // 背後だけ塗る）
    return (
      <View
        style={[
          styles.cell,
          styles.group,
          cellStyles.face.answering,
          { height },
        ]}
        accessibilityLabel={label}
      >
        {run.cells.map((member, i) => (
          <Pressable
            key={cellKeyOf(member)}
            onPress={() => onToggleCell(member)}
            accessibilityRole="button"
            accessibilityState={{ selected: true }}
            accessibilityLabel={t("removeFromSelection", {
              hai: haiIdToMpsz(member.agariHai),
            })}
            style={({ pressed }) => [
              styles.groupRow,
              i > 0 && styles.groupRowDivider,
              pressed && styles.groupRowPressed,
            ]}
          />
        ))}
        <InsetRing color={colors.amber500} borderRadius={radius.lg} />
        <View pointerEvents="none" style={styles.groupLabelWrap}>
          <Text style={styles.groupLabel} numberOfLines={3}>
            {label}
          </Text>
        </View>
      </View>
    );
  };

  const renderColumn = (isTsumo: boolean) => (
    <View style={styles.column}>
      <Text style={styles.header}>{t(isTsumo ? "tsumo" : "ron")}</Text>
      <View style={styles.cells}>
        {question.waits.map((wait) => {
          const cell = { agariHai: wait.agariHai, isTsumo };
          const key = cellKeyOf(cell);
          if (absorbed.has(key)) return undefined;
          const run = runs.get(key);
          if (run) return <Fragment key={key}>{renderRun(run)}</Fragment>;

          const answer = cellAnswers[key];
          const isSelected = selectedKeys.has(key);
          const state = waitCellStateOf(
            { isSelected, isAnswered: answer !== undefined, isTsumo },
            selectedIsTsumo,
          );
          return (
            <Fragment key={key}>
              {cellFace(
                state,
                answer ? formatAnswer(answer, isTsumo) : t(state),
                ROW_HEIGHT,
                () => onToggleCell(cell),
                isSelected,
              )}
            </Fragment>
          );
        })}
      </View>
    </View>
  );

  return (
    <View style={styles.grid}>
      <View style={styles.waitColumn}>
        <Text style={styles.header}>{t("wait")}</Text>
        <View style={styles.cells}>
          {question.waits.map((wait) => (
            <View key={wait.agariHai} style={styles.waitCell}>
              <LocaleHai hai={wait.agariHai} size="sm" />
            </View>
          ))}
        </View>
      </View>
      {renderColumn(true)}
      {renderColumn(false)}
    </View>
  );
}

const useStyles = themed((colors, scheme) =>
  StyleSheet.create({
    grid: {
      flexDirection: "row",
      gap: 8,
    },
    waitColumn: {
      width: WAIT_COLUMN_WIDTH,
    },
    column: {
      flex: 1,
      minWidth: 0,
    },
    header: {
      marginBottom: 8,
      textAlign: "center",
      fontSize: 14,
      fontWeight: "700",
      color: colors.surface700,
    },
    cells: {
      gap: ROW_GAP,
    },
    waitCell: {
      height: ROW_HEIGHT,
      alignItems: "center",
      justifyContent: "center",
    },
    // 高さは呼び出し側が行数から決めて渡す（列を行の高さで揃える）
    cell: {
      alignItems: "center",
      justifyContent: "center",
      borderWidth: borderWidth.panel,
      borderRadius: radius.lg,
      paddingHorizontal: 6,
      paddingVertical: 4,
    },
    cellText: {
      textAlign: "center",
      fontSize: 13,
      lineHeight: 17,
      fontWeight: "700",
    },
    group: {
      overflow: "hidden",
      paddingHorizontal: 0,
      paddingVertical: 0,
      alignItems: "stretch",
    },
    groupRow: {
      flex: 1,
      alignSelf: "stretch",
    },
    groupRowPressed: {
      backgroundColor: scheme === "dark" ? colors.amber900 : colors.amber100,
    },
    groupRowDivider: {
      borderTopWidth: borderWidth.panel,
      borderStyle: "dashed",
      borderTopColor: AMBER_300,
    },
    groupLabelWrap: {
      ...StyleSheet.absoluteFill,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 6,
    },
    groupLabel: {
      overflow: "hidden",
      borderRadius: radius.md,
      backgroundColor: scheme === "dark" ? colors.amber950 : colors.amber50,
      paddingHorizontal: 6,
      paddingVertical: 2,
      textAlign: "center",
      fontSize: 13,
      lineHeight: 17,
      fontWeight: "700",
      color: colors.surface900,
    },
  }),
);
