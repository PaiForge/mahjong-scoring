import type { JudgementVerdict } from "@mahjong-scoring/features/results/result-schemas";
import type { ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
} from "react-native";

import {
  ChevronDownIcon,
  ChevronRightIcon,
} from "../../components/icons/icons";
import { borderWidth, radius } from "../../lib/theme";
import { themed, useColors } from "../../lib/use-theme";

/** 押すとシート（役一覧・点数表）を開く行の処理 */
interface DetailTableRowLink {
  readonly onPress: () => void;
  /** 押すと何が起きるか（「役一覧で見る」「点数表で見る」） */
  readonly accessibilityHint: string;
}

/**
 * 押すと行のすぐ下に中身を開閉する行の処理（答え合わせの正解の行で点数表の
 * 抜粋を開く）
 */
export interface DetailTableRowExpansion {
  /** 中身が開いているか */
  readonly expanded: boolean;
  readonly onToggle: () => void;
  /** 押すと何が起きるか（「点数表で見る」） */
  readonly accessibilityHint: string;
  /**
   * 開いている間、行のすぐ下に出すもの。字下げせず表の幅いっぱいに置く
   * （点数表の抜粋。答え合わせの一覧の点数の行の `expandedLayout="flush"` と同じ）
   */
  readonly content: ReactNode;
  /** Maestro のフローで引く印 */
  readonly testID?: string;
}

/** 内訳の表の 1 行 */
interface DetailTableRow {
  readonly label: string;
  readonly value: ReactNode;
  readonly tone?: JudgementVerdict;
  /**
   * 渡すと行全体が押せる面になり、右端に矢印を出す（役名の行で役一覧を
   * その役で開く）
   */
  readonly link?: DetailTableRowLink;
  /**
   * 渡すと行全体が押せる面になり、右端に下向きの矢印（開いている間は上向き）
   * を出して、押すと行のすぐ下に中身を開閉する。`link` とは併用しない
   */
  readonly expansion?: DetailTableRowExpansion;
}

const useToneColor = themed(
  (colors): Readonly<Record<JudgementVerdict, string>> => ({
    correct: colors.success,
    incorrect: colors.destructive,
  }),
);

interface DetailTableProps {
  readonly title?: string;
  readonly rows: readonly DetailTableRow[];
  /** 合計の行（一段濃い灰の線で区切る） */
  readonly total?: Omit<DetailTableRow, "tone" | "link">;
  /**
   * 合計の後に出す最終的な値（符の「切り上げ後 40符」）。表の結論なので、
   * 値を表の中でいちばん大きく濃くする（web の `DetailTable` と同じ）
   */
  readonly conclusion?: {
    readonly label: string;
    readonly value: string;
  };
  readonly note?: string;
  /**
   * 答えの値の行（`conclusion` があればその行、無ければ合計の行）を押した
   * ときの処理。渡すとその行が押せる面になり、押すと点数表が開く。切り上げ
   * 前の合計は点数表の行に無いので、結論があるときは合計を押せるようにしない
   */
  readonly answerLink?: DetailTableRowLink;
  /**
   * 押せる行が無くても、どの行にも矢印のぶんの幅を空ける。右端に矢印を持つ
   * 一覧の行の下に開いて置くとき（答え合わせの一覧の内訳）、表の値の右端を
   * 上の行の値とそろえる
   */
  readonly alignWithChevron?: boolean;
}

/** Maestro のフローで引く、押すと点数表が開く答えの値の行の印 */
const ANSWER_LINK_TEST_ID = "detail-table-answer-link";

/** 表の文字の大きさ（本文と同じ 15pt。web の 14px を写さない） */
const FONT_SIZE = 15;

/** 押せる行の右端の矢印の大きさ */
const CHEVRON_SIZE = 16;

/**
 * 表の 1 行。`link` があれば行全体を押せる面にして右端に矢印を出す
 *
 * 押したときの地の色は行の左右へ少しはみ出させ、文字の左端は押せない行と
 * そろえる（{@link import("../../components/link-row").LinkRow} の枠の無い行と同じ）。
 */
function Row({
  label,
  value,
  labelStyle,
  valueStyle,
  link,
  expansion,
  divider,
  chevronSlot,
  testID,
}: {
  readonly label: string;
  readonly value: ReactNode;
  readonly labelStyle: StyleProp<TextStyle>;
  readonly valueStyle: StyleProp<TextStyle>;
  readonly link?: DetailTableRowLink;
  readonly expansion?: DetailTableRowExpansion;
  /** 行の上の線（`row` は行の間の淡い線、`total` は合計の上の一段濃い線） */
  readonly divider?: "row" | "total";
  /**
   * 押せない行にも矢印のぶんの幅を空けるか。同じ表に押せる行があるとき、
   * 値の右端を矢印の有無に依らずそろえる
   */
  readonly chevronSlot: boolean;
  readonly testID?: string;
}) {
  const styles = useStyles();
  const colors = useColors();
  const body = (
    <>
      <Text style={[styles.text, styles.label, labelStyle]}>{label}</Text>
      <View style={styles.valueCell}>
        {typeof value === "string" || typeof value === "number" ? (
          <Text style={[styles.text, styles.value, valueStyle]}>{value}</Text>
        ) : (
          value
        )}
      </View>
    </>
  );
  // 線は外側の箱に引き、押したときの地（左右にはみ出して角が丸い）に掛けない
  const dividerStyle = [
    divider === "row" && styles.rowDivider,
    divider === "total" && styles.totalDivider,
  ];
  if (expansion !== undefined) {
    return (
      <View style={dividerStyle}>
        <Pressable
          onPress={expansion.onToggle}
          accessibilityRole="button"
          accessibilityHint={expansion.accessibilityHint}
          accessibilityState={{ expanded: expansion.expanded }}
          testID={expansion.testID}
          style={({ pressed }) => [
            styles.row,
            styles.pressableRow,
            pressed && styles.pressed,
          ]}
        >
          {body}
          <View
            style={[
              styles.chevronSlot,
              expansion.expanded && styles.chevronOpen,
            ]}
          >
            <ChevronDownIcon size={CHEVRON_SIZE} color={colors.surface400} />
          </View>
        </Pressable>
        {expansion.expanded && (
          <View style={styles.expanded}>{expansion.content}</View>
        )}
      </View>
    );
  }
  if (link === undefined) {
    return (
      <View style={[styles.row, ...dividerStyle]}>
        {body}
        {chevronSlot && <View style={styles.chevronSlot} />}
      </View>
    );
  }
  return (
    <View style={dividerStyle}>
      <Pressable
        onPress={link.onPress}
        accessibilityRole="button"
        accessibilityHint={link.accessibilityHint}
        testID={testID}
        style={({ pressed }) => [
          styles.row,
          styles.pressableRow,
          pressed && styles.pressed,
        ]}
      >
        {body}
        <View style={styles.chevronSlot}>
          <ChevronRightIcon size={CHEVRON_SIZE} color={colors.surface400} />
        </View>
      </Pressable>
    </View>
  );
}

/**
 * ラベルと値の 2 列の表（web の `DetailTable`）
 * 内訳表
 *
 * 答え合わせ（正解とあなたの回答）や符・翻の内訳に使う。
 *
 * web は押せる値に点線の下線を敷き、押せる役名を色と ⓘ で示すが、アプリでは
 * iOS の一覧の定石どおり、押せる行は行全体を押せる面にして右端の矢印で示す
 * （答え合わせの一覧 `ResultTableFrame` の行と同じ）。行の下に中身を開閉する
 * 行（`expansion`）は下向きの矢印で示す（同じ一覧の点数の行と同じ）。
 *
 * 合計がそのまま答えにならないとき（符の切り上げ）は `conclusion` で答えを
 * 合計の下に据える。小さな補足（「32符 → 40符（切り上げ）」）では、内訳の
 * 合計と答えのどちらが正解なのかが一目で読めない。強調は結論の 1 か所だけ。
 */
export function DetailTable({
  title,
  rows,
  total,
  conclusion,
  note,
  answerLink,
  alignWithChevron = false,
}: DetailTableProps) {
  const styles = useStyles();
  const colors = useColors();
  const toneColor = useToneColor();
  const chevronSlot =
    alignWithChevron ||
    answerLink !== undefined ||
    rows.some((row) => row.link !== undefined || row.expansion !== undefined);
  return (
    <View style={styles.root}>
      {title !== undefined && <Text style={styles.title}>{title}</Text>}
      <View>
        {rows.map((row, i) => (
          <Row
            key={i}
            label={row.label}
            value={row.value}
            labelStyle={styles.rowLabel}
            valueStyle={{
              color: row.tone ? toneColor[row.tone] : colors.surface700,
            }}
            link={row.link}
            expansion={row.expansion}
            divider={i > 0 ? "row" : undefined}
            chevronSlot={chevronSlot}
          />
        ))}
        {total !== undefined && (
          <Row
            label={total.label}
            value={total.value}
            labelStyle={styles.totalText}
            valueStyle={styles.totalText}
            link={conclusion === undefined ? answerLink : undefined}
            divider={rows.length > 0 ? "total" : undefined}
            chevronSlot={chevronSlot}
            testID={ANSWER_LINK_TEST_ID}
          />
        )}
        {conclusion !== undefined && (
          <Row
            label={conclusion.label}
            value={conclusion.value}
            labelStyle={styles.conclusionLabel}
            valueStyle={styles.conclusionValue}
            link={answerLink}
            divider="row"
            chevronSlot={chevronSlot}
            testID={ANSWER_LINK_TEST_ID}
          />
        )}
      </View>
      {note !== undefined && <Text style={styles.note}>{note}</Text>}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    root: {
      gap: 6,
    },
    title: {
      fontSize: FONT_SIZE,
      fontWeight: "700",
      color: colors.surface900,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      minHeight: 44,
      paddingVertical: 10,
    },
    pressableRow: {
      marginHorizontal: -8,
      paddingHorizontal: 8,
      borderRadius: radius.md,
    },
    pressed: {
      backgroundColor: colors.surface100,
    },
    chevronSlot: {
      width: CHEVRON_SIZE,
    },
    chevronOpen: {
      transform: [{ rotate: "180deg" }],
    },
    expanded: {
      paddingBottom: 8,
    },
    rowDivider: {
      borderTopWidth: borderWidth.panel,
      borderTopColor: colors.surface200,
    },
    totalDivider: {
      borderTopWidth: borderWidth.panel,
      borderTopColor: colors.surface300,
    },
    text: {
      fontSize: FONT_SIZE,
    },
    label: {
      flexShrink: 1,
    },
    rowLabel: {
      color: colors.surface700,
    },
    valueCell: {
      flex: 1,
      alignItems: "flex-end",
    },
    value: {
      textAlign: "right",
    },
    totalText: {
      fontWeight: "700",
      color: colors.surface900,
    },
    conclusionLabel: {
      color: colors.surface600,
    },
    conclusionValue: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.surface900,
    },
    note: {
      textAlign: "right",
      fontSize: 13,
      color: colors.surface500,
    },
  }),
);
