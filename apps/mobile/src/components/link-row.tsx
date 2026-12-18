import { createContext, useContext, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useLinkStyles } from "../lib/link-styles";
import { panelFrameStyle } from "../lib/panel-styles";
import { themed, useColors } from "../lib/use-theme";
import { Divider } from "./divider";
import { ChevronRightIcon } from "./icons/icons";

/**
 * 行が枠の中にあるか（枠の中では行の内側いっぱいを押したときの面にし、
 * 左右に余白を取る。枠の無いリストでは負のマージンで面を左右に広げつつ、
 * 文字の左端を隣の本文とそろえる）
 */
const LinkRowFramedContext = createContext(false);

interface LinkRowProps {
  readonly onPress: () => void;
  readonly title: string;
  readonly description?: string;
  readonly leading?: ReactNode;
  readonly trailing?: ReactNode;
  /** 読み上げの名前。省略時は行の中の文字をそのまま読む */
  readonly accessibilityLabel?: string;
  /**
   * 題名を太字にしない。並んだ行の一部だけを太字で目立たせるとき（未読の
   * 通知だけを太字にする等）に、残りの行に渡す
   */
  readonly plainTitle?: boolean;
  /**
   * 並んだ行の中で「次に開く 1 行」を琥珀の地で示す（レッスンの目次の
   * 「次はここから」）。読み上げには選択中として伝える
   */
  readonly highlighted?: boolean;
  /**
   * 並びには残すが開けない行（アプリに本文が無いレッスン）。題名を淡くし、
   * 右端の矢印を出さず、押しても何も起きない
   */
  readonly disabled?: boolean;
  /** Maestro のフローで引く印 */
  readonly testID?: string;
}

/**
 * 読む・見るためのリンク 1 行（web の `LinkRow`）
 *
 * 太枠 + ハードシャドウは「押して始める面」の記号なので、見に行くだけの導線は
 * カードにせずこれを使う。押せることは行の形（右端の矢印と押したときの地の色）
 * で示し、題名は地の文と同じ濃さにする（`useLinkStyles().rowTitle`）。
 *
 * 左右の部品（アイコン・済みの印・矢印）は行の高さの中央に置く。web は題名の
 * 1 行目にそろえるが、説明が付いて行が高くなると矢印が上に浮いて見えるため、
 * iOS の一覧（設定アプリ等）と同じ中央揃えにする。
 */
export function LinkRow({
  onPress,
  title,
  description,
  leading,
  trailing,
  accessibilityLabel,
  plainTitle = false,
  highlighted = false,
  disabled = false,
  testID,
}: LinkRowProps) {
  const styles = useStyles();
  const linkStyles = useLinkStyles();
  const colors = useColors();
  const framed = useContext(LinkRowFramedContext);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole={disabled ? undefined : "link"}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected: highlighted }}
      testID={testID}
      style={({ pressed }) => [
        styles.row,
        framed && styles.rowFramed,
        highlighted && styles.highlighted,
        pressed && styles.pressed,
      ]}
    >
      {leading !== undefined && <View style={styles.side}>{leading}</View>}
      <View style={styles.body}>
        <Text
          style={[
            styles.title,
            linkStyles.rowTitle,
            plainTitle && styles.plainTitle,
            disabled && styles.disabledTitle,
          ]}
        >
          {title}
        </Text>
        {description !== undefined && (
          <Text style={styles.description}>{description}</Text>
        )}
      </View>
      {trailing !== undefined && <View style={styles.side}>{trailing}</View>}
      {/* 右端の印（完了など）があっても矢印は残す。行全体が押せることを示すのは
          矢印で、印は状態を言うだけ（web と同じ） */}
      {!disabled && (
        <View style={styles.side}>
          <ChevronRightIcon size={18} color={colors.surface400} />
        </View>
      )}
    </Pressable>
  );
}

/**
 * {@link LinkRow} を並べる枠（web の `LinkRowList`）
 *
 * 既定は細枠の面（`card`）に行を並べ、行の間を淡い実線で区切る（iOS の「グループ化
 * された一覧」と同じ形）。影は持たない — 影は「押して始める面」の記号で、
 * 読みに行くだけの行には付けない。
 *
 * 既に枠を持つ面の内側（道場の級のカード）に置くときは `inset` を渡す。枠を
 * 重ねると入れ子の箱が増えるため、枠を持たず区切り線だけで並べ、行の文字の
 * 左端をカードの本文とそろえる。
 */
export function LinkRowList({
  children,
  inset = false,
}: {
  readonly children: ReactNode;
  /** 枠を持つ面の内側に置くとき true（枠を描かない） */
  readonly inset?: boolean;
}) {
  const styles = useStyles();
  const items = Array.isArray(children) ? children.flat() : [children];
  const rows = items.filter(Boolean);
  return (
    <LinkRowFramedContext value={!inset}>
      <View style={inset ? undefined : styles.frame}>
        {rows.map((child, i) => (
          <View key={i}>
            {child}
            {i < rows.length - 1 && <Divider tone={inset ? "panel" : "row"} />}
          </View>
        ))}
      </View>
    </LinkRowFramedContext>
  );
}

const useStyles = themed((colors, scheme) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 12,
      paddingHorizontal: 8,
      marginHorizontal: -8,
      borderRadius: 14,
    },
    rowFramed: {
      paddingVertical: 14,
      paddingHorizontal: 16,
      marginHorizontal: 0,
      borderRadius: 0,
    },
    frame: panelFrameStyle(colors),
    // ダークは淡い琥珀が暗い面の上で浮くので、同じ色相の 950 に落とす
    highlighted: {
      backgroundColor: scheme === "dark" ? colors.amber950 : colors.amber50,
    },
    pressed: {
      backgroundColor: colors.surface50,
    },
    side: {
      minHeight: 20,
      justifyContent: "center",
    },
    body: {
      flex: 1,
      minWidth: 0,
    },
    title: {
      fontSize: 15,
    },
    plainTitle: {
      fontWeight: "400",
    },
    disabledTitle: {
      color: colors.surface400,
    },
    description: {
      marginTop: 2,
      fontSize: 13,
      lineHeight: 18,
      color: colors.surface500,
    },
  }),
);
