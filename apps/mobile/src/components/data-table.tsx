import type { ReactNode } from "react";
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";

import { panelFrameStyle } from "../lib/panel-styles";
import { borderWidth } from "../lib/theme";
import { themed } from "../lib/use-theme";

/** 表の列 */
export interface DataTableColumn {
  readonly label: string;
  readonly align?: "left" | "right" | "center";
  /** 列幅の比（flex）。省略時は 1 */
  readonly flex?: number;
  /** 固定幅（px）。指定すると flex より優先し、残りを他の列が分ける */
  readonly width?: number;
}

/**
 * 区切りの行（web の表で `colSpan` で全列にまたがる小見出しの行）
 *
 * 行を区分ごとにまとめる表で、区分の名前を全幅に置く。
 */
interface DataTableSectionRow {
  readonly section: string;
}

/** 本体の 1 行。セルの並びか、区切りの行 */
type DataTableRow = readonly ReactNode[] | DataTableSectionRow;

/** セルの余白の段階（web の `DataTableHeaderCell` の `density`） */
type DataTableDensity = "regular" | "dense";

interface DataTableProps {
  readonly columns: readonly DataTableColumn[];
  /** 行ごとのセル。文字列・数はそのまま Text にする。区切りの行も混ぜられる */
  readonly rows: readonly DataTableRow[];
  /** セルの余白。列が多く狭い表（点数表など）は "dense" で詰める */
  readonly density?: DataTableDensity;
  /**
   * 見出しのセルに足す体裁（列の番号を受ける）。表の中の 1 か所を指す
   * ハイライト（点数早見表の正解の列）に使う
   */
  readonly headerCellStyle?: (column: number) =>
    | {
        readonly cell?: StyleProp<ViewStyle>;
        readonly text?: StyleProp<TextStyle>;
      }
    | undefined;
  /** 本体のセルに足す体裁（行と列の番号を受ける）。ハイライトに使う */
  readonly cellStyle?: (row: number, column: number) => StyleProp<ViewStyle>;
  /**
   * 外枠。`panel`（既定）は角丸の細枠。`none` は左右の線と角丸を持たず、上下の
   * 線だけを引く — すでに枠を持つ面（答え合わせの一覧）の幅いっぱいに置くとき、
   * 枠が二重にならないようにする
   */
  readonly frame?: DataTableFrame;
}

/** 表の外枠の種類 */
export type DataTableFrame = "panel" | "none";

/**
 * データテーブル（web の `DataTable` = 細枠・淡い緑の見出し行・淡い実線の行区切り）
 *
 * 表を作るときは直接 View を並べずこれを使う。
 */
export function DataTable({
  columns,
  rows,
  density = "regular",
  headerCellStyle,
  cellStyle: extraCellStyle,
  frame = "panel",
}: DataTableProps) {
  const styles = useStyles();
  // `width: 0` は、シートの中で列がずれないようにするため。シート（BottomSheet）は
  // 中身をまず幅を決めずに測り、`flex` だけだとそのとき文字の長さで決まった列幅の
  // 元（Yoga の computedFlexBasis）が、幅の決まった 2 回目にも使い回される。行ごとに
  // 列がずれ、縮まないので右端が切れる。0 と決めておけば、いつも比だけで分かれる
  const sizeOf = (i: number) => {
    const col = columns[i];
    return col?.width === undefined
      ? { flex: col?.flex ?? 1, width: 0 }
      : { width: col.width, flexGrow: 0, flexShrink: 0 };
  };
  const cellStyle = density === "dense" ? styles.cellDense : styles.cell;
  const alignOf = (i: number) => columns[i]?.align ?? "left";
  const justify = (i: number) =>
    alignOf(i) === "right"
      ? "flex-end"
      : alignOf(i) === "center"
        ? "center"
        : "flex-start";
  return (
    <View style={frame === "panel" ? styles.frame : styles.frameless}>
      <View style={[styles.row, styles.header]}>
        {columns.map((col, i) => {
          const extra = headerCellStyle?.(i);
          return (
            <View
              key={i}
              style={[
                cellStyle,
                sizeOf(i),
                { alignItems: justify(i) },
                extra?.cell,
              ]}
            >
              <Text style={[styles.headerText, extra?.text]}>{col.label}</Text>
            </View>
          );
        })}
      </View>
      {rows.map((cells, r) =>
        "section" in cells ? (
          <View key={r} style={[styles.section, r > 0 && styles.divider]}>
            <Text style={styles.sectionText}>{cells.section}</Text>
          </View>
        ) : (
          <View key={r} style={[styles.row, r > 0 && styles.divider]}>
            {cells.map((cell, i) => (
              <View
                key={i}
                style={[
                  cellStyle,
                  sizeOf(i),
                  { alignItems: justify(i) },
                  extraCellStyle?.(r, i),
                ]}
              >
                {typeof cell === "string" || typeof cell === "number" ? (
                  <Text style={[styles.text, { textAlign: alignOf(i) }]}>
                    {cell}
                  </Text>
                ) : (
                  cell
                )}
              </View>
            ))}
          </View>
        ),
      )}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    frame: panelFrameStyle(colors),
    frameless: {
      borderTopWidth: borderWidth.panel,
      borderBottomWidth: borderWidth.panel,
      borderColor: colors.panel,
      backgroundColor: colors.card,
    },
    row: {
      flexDirection: "row",
      // セルを行の高さいっぱいに伸ばす（中身はセルの justifyContent で縦中央）。
      // 伸ばさないとハイライトの塗りが行の途中で切れる
      alignItems: "stretch",
    },
    header: {
      backgroundColor: colors.surface50,
      borderBottomWidth: 1,
      borderBottomColor: colors.panel,
    },
    divider: {
      borderTopWidth: 1,
      borderTopColor: colors.surface100,
    },
    section: {
      backgroundColor: colors.surface50,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    sectionText: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.surface600,
    },
    cell: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      justifyContent: "center",
    },
    cellDense: {
      paddingHorizontal: 6,
      paddingVertical: 8,
      justifyContent: "center",
    },
    headerText: {
      fontSize: 14,
      fontWeight: "500",
      color: colors.surface600,
    },
    text: {
      fontSize: 14,
      color: colors.surface700,
    },
  }),
);
