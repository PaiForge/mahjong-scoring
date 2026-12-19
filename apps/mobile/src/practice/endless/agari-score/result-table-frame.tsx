import { createContext, useContext, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import type { ResultAnswerCell } from "@mahjong-scoring/features/results/score-result-rows";

import { Divider } from "../../../components/divider";
import {
  ChevronDownIcon,
  ChevronRightIcon,
} from "../../../components/icons/icons";
import { panelFrameStyle } from "../../../lib/panel-styles";
import { radius } from "../../../lib/theme";
import { themed, useColors } from "../../../lib/use-theme";
import { JudgementMark } from "../../components/judgement-mark";

/** 行が自前の枠を持たない面（聴牌形のタブパネル）の中にあるか */
const EmbeddedContext = createContext(false);

/**
 * 答え合わせの一覧の外枠（web の `ResultTableFrame`）
 * 結果表の枠
 *
 * web は「項目 / あなたの回答 / 正解」の 3 列の表だが、アプリでは列見出しを
 * 持つ表にせず、iOS の「グループ化された一覧」（設定アプリ・{@link import("../../../components/link-row").LinkRowList}）
 * と同じ形で項目（役・翻数・符・点数）を 1 行ずつ並べる。列見出しと正解の列の
 * 帯は、狭い画面で 3 列に割ると値が詰まり、スマホの一覧として見慣れない形に
 * なるため持たない。代わりに各行が「正解」「あなたの回答」の小さな見出しを
 * 値の前に添える（{@link ResultRow}）。
 *
 * 点数計算の結果と役なしのマス（聴牌形の点数計算）で同じ枠を使い、タブを
 * 切り替えても一覧の形が変わらないようにする。行は呼び出し側が項目ごとに
 * {@link ResultSection} で渡す。翻数・符の内訳は、その行を押したときに行の
 * すぐ下に開く（{@link ResultRow} の `expandedContent`）。
 */
export function ResultTableFrame({
  children,
  embedded = false,
}: {
  readonly children: ReactNode;
  /**
   * 既に白い枠を持つ面の中に置くか（聴牌形の点数計算のタブパネル）。
   * 真なら一覧自身の枠と行の左右の余白を外す（白い枠の入れ子にしない）
   */
  readonly embedded?: boolean;
}) {
  const styles = useStyles();
  return (
    <EmbeddedContext value={embedded}>
      <View style={embedded ? undefined : styles.frame}>{children}</View>
    </EmbeddedContext>
  );
}

/**
 * 一覧の項目 1 つ（web の項目ごとの `<tbody>`）
 * 結果表の項目
 *
 * 項目の境目に一覧の行と同じ淡い線を引く。
 */
export function ResultSection({
  first = false,
  children,
}: {
  /** 先頭の項目（上に線を引かない） */
  readonly first?: boolean;
  readonly children: ReactNode;
}) {
  const embedded = useContext(EmbeddedContext);
  return (
    <View>
      {!first && <Divider tone={embedded ? "panel" : "row"} />}
      {children}
    </View>
  );
}

/** 行を押したときの処理と、右端の矢印の向き */
interface ResultRowAction {
  readonly onPress: () => void;
  /**
   * `open` はシート（役一覧）を開く行で右向きの矢印、`expand` は
   * 行のすぐ下の内訳を開閉する行で下向きの矢印（開いている間は上向き）
   */
  readonly kind: "open" | "expand";
  /** `expand` の行の内訳が開いているか */
  readonly expanded?: boolean;
  /** 押すと何が起きるかの読み上げ */
  readonly accessibilityHint: string;
  /** Maestro のフローで引く印 */
  readonly testID?: string;
}

/**
 * 一覧の 1 行（項目名 / 正解 / あなたの回答）
 * 結果表の行
 *
 * 左に項目名、右に正解の値とその下にあなたの回答を右端でそろえて重ねる。
 * 2 つの値の右端が縦にそろうので、横に並べた列と同じく桁を見比べられる。
 * 正解を上に置くのは、答え合わせで覚えて帰るのが正解のほうだから。
 *
 * `action` を渡すと行全体が押せる面になり、右端に矢印を出す（iOS の一覧の
 * 定石）。web は値そのものに点線の下線を敷いて押せることを示すが、アプリでは
 * 行の矢印と押している間の地の色で示す。
 *
 * `expand` の行は、開いている間だけ `expandedContent`（その項目の内訳・
 * 点数の行なら点数表の抜粋）を行のすぐ下に出す（iOS の開閉する一覧の定石）。
 * web のように翻数・符の内訳を一覧の下の 1 つの入口にまとめると、押した行と
 * 開いた内訳が離れ、どちらの内訳かを切り替えで選び直させることになる。内訳は
 * 一段字下げした淡い地に載せ、行そのものの続きではなく行に付く注釈であることを
 * 示す。表（点数表の抜粋）は字下げすると左だけ余白が広い箱になるので、
 * `expandedLayout="flush"` で余白なしの幅いっぱいに置く。
 */
export function ResultRow({
  label,
  answer,
  correct,
  final = false,
  action,
  expandedContent,
  expandedLayout = "indented",
}: {
  readonly label: string;
  readonly answer: ReactNode;
  readonly correct: ReactNode;
  /**
   * 最後の行（点数）。翻・符から出る最終的な答えなので、項目名を濃くして
   * 途中の値と分ける（値の大きさは {@link CorrectValue} の `emphasis`）
   */
  readonly final?: boolean;
  readonly action?: ResultRowAction;
  /** `expand` の行が開いている間、行のすぐ下に出すもの（その項目の内訳・点数表の抜粋） */
  readonly expandedContent?: ReactNode;
  /**
   * 開いた中身の置き方。`indented`（既定）は項目名より一段字下げする（内訳の
   * 行）。`flush` は余白を持たず、幅いっぱいに置く（表）
   */
  readonly expandedLayout?: "indented" | "flush";
}) {
  const styles = useStyles();
  const colors = useColors();
  const t = useTranslations("agariScore");
  const embedded = useContext(EmbeddedContext);
  const body = (
    <>
      <Text style={[styles.label, final && styles.labelFinal]}>{label}</Text>
      <View style={styles.values}>
        <View style={styles.valueLine}>
          <Text style={styles.caption}>{t("result.headers.correct")}</Text>
          <View style={styles.valueSlot}>{correct}</View>
        </View>
        <View style={styles.valueLine}>
          <Text style={styles.caption}>{t("result.headers.answer")}</Text>
          <View style={styles.valueSlot}>{answer}</View>
        </View>
      </View>
    </>
  );
  const rowStyle = [styles.row, embedded && styles.rowEmbedded];
  if (action === undefined) return <View style={rowStyle}>{body}</View>;
  const Chevron = action.kind === "open" ? ChevronRightIcon : ChevronDownIcon;
  const expanded =
    action.kind === "expand" &&
    action.expanded === true &&
    expandedContent !== undefined;
  return (
    <>
      <Pressable
        onPress={action.onPress}
        accessibilityRole="button"
        accessibilityHint={action.accessibilityHint}
        accessibilityState={
          action.kind === "expand"
            ? { expanded: action.expanded ?? false }
            : undefined
        }
        testID={action.testID}
        style={({ pressed }) => [...rowStyle, pressed && styles.pressed]}
      >
        {body}
        <View style={action.expanded === true && styles.chevronOpen}>
          <Chevron size={18} color={colors.surface400} />
        </View>
      </Pressable>
      {expanded && (
        <View
          style={[
            styles.expanded,
            embedded && styles.expandedEmbedded,
            expandedLayout === "flush" &&
              (embedded ? styles.expandedFlushEmbedded : styles.expandedFlush),
          ]}
        >
          {expandedContent}
        </View>
      )}
    </>
  );
}

/**
 * 「あなたの回答」の未回答の値（web の `ResultUnansweredCell`）
 * 未回答セル
 */
export function ResultUnansweredValue() {
  const styles = useStyles();
  const t = useTranslations("agariScore");
  return <Text style={styles.unanswered}>{t("result.unanswered")}</Text>;
}

/**
 * 「あなたの回答」の値（features の {@link ResultAnswerCell} を描く）
 * 回答の値
 *
 * 和了形の結果と役なしのマスの結果が同じ形の回答を渡し、判定付きの値と
 * 未回答の印の描き分けをここ 1 か所に置く。
 */
export function ResultAnswerValue({
  cell,
}: {
  readonly cell: ResultAnswerCell;
}) {
  return cell.kind === "judged" ? (
    <JudgedValue value={cell.value} isCorrect={cell.isCorrect} />
  ) : (
    <ResultUnansweredValue />
  );
}

/**
 * 正誤の色と記号を付けた「あなたの回答」の値
 * 判定付きの値
 *
 * 印は盤面の下の正誤カウンタと同じ丸い枠の印の縮小版（`compactBadge`）。
 */
function JudgedValue({
  value,
  isCorrect,
}: {
  readonly value: string;
  readonly isCorrect: boolean;
}) {
  const styles = useStyles();
  const colors = useColors();
  const tCommon = useTranslations("common");
  return (
    <View style={styles.judged}>
      {/* 印は値の前に置く。後ろに置くと正解の値と右端がそろわない */}
      <JudgementMark
        verdict={isCorrect ? "correct" : "incorrect"}
        variant="compactBadge"
        size={12}
        accessibilityLabel={tCommon(isCorrect ? "correct" : "incorrect")}
      />
      <Text
        style={[
          styles.answerText,
          {
            color: isCorrect ? colors.successStrong : colors.destructiveStrong,
          },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

/**
 * 正解の値（太字）
 *
 * 押して何かを開くのは行（{@link ResultRow} の `action`）で、値そのものは
 * 文字のまま。
 */
export function CorrectValue({
  value,
  emphasis = false,
}: {
  readonly value: string;
  /**
   * 最終的な答え（点数）として一段大きくする。それ以上大きくしないのは、
   * ツモの支払い（「1300・2600点」等）が行に収まらなくなるため
   */
  readonly emphasis?: boolean;
}) {
  const styles = useStyles();
  return (
    <Text style={[styles.correctText, emphasis && styles.correctEmphasis]}>
      {value}
    </Text>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    frame: panelFrameStyle(colors),
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      minHeight: 44,
      paddingVertical: 12,
      paddingHorizontal: 16,
    },
    rowEmbedded: {
      // 枠の中の本文と左端をそろえつつ、押したときの地は少し外へ広げる
      paddingHorizontal: 8,
      marginHorizontal: -8,
    },
    pressed: {
      backgroundColor: colors.surface50,
    },
    expanded: {
      // 項目名より一段字下げし、内訳の行の値の右端は行の値とほぼそろえる
      paddingLeft: 32,
      paddingRight: 16,
      paddingBottom: 4,
      backgroundColor: colors.surface50,
    },
    expandedEmbedded: {
      paddingLeft: 16,
      paddingRight: 8,
      marginBottom: 8,
      borderRadius: radius.md,
    },
    expandedFlush: {
      // 余白を持たない。左右の余白は中身が決める
      paddingLeft: 0,
      paddingRight: 0,
      paddingBottom: 0,
    },
    expandedFlushEmbedded: {
      paddingLeft: 0,
      paddingRight: 0,
    },
    chevronOpen: {
      transform: [{ rotate: "180deg" }],
    },
    label: {
      fontSize: 15,
      color: colors.surface700,
    },
    labelFinal: {
      fontWeight: "700",
      color: colors.surface900,
    },
    values: {
      flex: 1,
      minWidth: 0,
      alignItems: "flex-end",
      gap: 4,
    },
    valueLine: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-end",
      gap: 8,
      maxWidth: "100%",
    },
    valueSlot: {
      flexShrink: 1,
      alignItems: "flex-end",
    },
    caption: {
      fontSize: 12,
      color: colors.surface500,
    },
    correctText: {
      textAlign: "right",
      fontSize: 16,
      fontWeight: "700",
      color: colors.surface900,
    },
    correctEmphasis: {
      fontSize: 18,
    },
    answerText: {
      textAlign: "right",
      fontSize: 15,
    },
    judged: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "flex-end",
      alignItems: "center",
      gap: 4,
    },
    unanswered: {
      textAlign: "right",
      fontSize: 15,
      color: colors.surface400,
    },
  }),
);
