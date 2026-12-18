import { Fragment } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { radius } from "../lib/theme";
import { themed } from "../lib/use-theme";

/** チップ 1 つ */
interface FilterChipOption<T extends string> {
  readonly value: T;
  readonly label: string;
}

interface FilterChipsProps<T extends string> {
  /** 選択肢のまとまり（「すべて」/ 段級位 / 分野）。並びは続けて流す */
  readonly groups: readonly (readonly FilterChipOption<T>[])[];
  readonly selected: T;
  readonly onSelect: (value: T) => void;
  readonly accessibilityLabel?: string;
}

/** 画面の左右の余白（`Screen` の本文の `paddingHorizontal`）。チップの列はこの外まで流す */
const SCREEN_GUTTER = 16;

/**
 * 絞り込みのチップの列（web の練習一覧の絞り込み）
 * 絞り込みチップ
 *
 * 一覧の絞り込みに使う。web は 1 つの細枠の溝に選択肢を詰めて 1 行に収めるが、
 * それが収まるのは文字が 12px・押せる高さが 30px と小さいため。モバイルの
 * 本文の大きさで並べると画面からはみ出し、溝のまま横にスクロールさせると枠の
 * 端が途中で切れて見える。そこで形はスマホアプリの定石（独立したチップを
 * 横 1 列に並べ、画面の端まで流す）にし、色だけ web の値を写す: 選んだチップは
 * 緑の地に白抜き、それ以外は淡い灰色の地に細枠と灰色の文字。
 *
 * 2〜3 択の表示切り替え（親 / 子、ロン / ツモ）は {@link ToggleGroup}
 * （セグメントコントロール）を使う。
 */
export function FilterChips<T extends string>({
  groups,
  selected,
  onSelect,
  accessibilityLabel,
}: FilterChipsProps<T>) {
  const styles = useStyles();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      // キーボードが出ている間（検索欄に打った直後）も 1 回のタップで選べるようにする。
      // 既定では、スクロールの枠の中の最初のタップはキーボードを閉じるだけで終わる
      keyboardShouldPersistTaps="handled"
      accessibilityLabel={accessibilityLabel}
      style={styles.scroll}
      contentContainerStyle={styles.content}
    >
      <View style={styles.row} accessibilityRole="radiogroup">
        {groups.map((group, gi) => (
          <Fragment key={gi}>
            {group.map((option) => {
              const isActive = option.value === selected;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => onSelect(option.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isActive }}
                  hitSlop={CHIP_HIT_SLOP}
                  style={({ pressed }) => [
                    styles.chip,
                    isActive && styles.chipActive,
                    pressed && !isActive && styles.chipPressed,
                  ]}
                >
                  <Text style={[styles.label, isActive && styles.labelActive]}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </Fragment>
        ))}
      </View>
    </ScrollView>
  );
}

/**
 * チップの当たり判定を上下に広げる量。見た目は 36pt のまま、押せる高さを 44pt にする。
 * 横スクロールの枠は外側の指を受けないので、枠も同じ量だけ上下に広げ、
 * 負の margin で前後の部品との間隔を元のまま保つ
 */
const CHIP_SLOP = 4;
const CHIP_HIT_SLOP = { top: CHIP_SLOP, bottom: CHIP_SLOP } as const;

const useStyles = themed((colors) =>
  StyleSheet.create({
    scroll: {
      flexGrow: 0,
      marginHorizontal: -SCREEN_GUTTER,
      marginVertical: -CHIP_SLOP,
    },
    content: {
      paddingHorizontal: SCREEN_GUTTER,
      paddingVertical: CHIP_SLOP,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    chip: {
      minHeight: 36,
      justifyContent: "center",
      borderRadius: radius.full,
      borderWidth: 1,
      borderColor: colors.panel,
      backgroundColor: colors.surface50,
      paddingHorizontal: 14,
    },
    // 選択中は選択中の塗りに明るい枠（ダークの `selected` は地との差が小さく、
    // 枠が選択中を示す。ライトは枠と塗りが同じ墨）
    chipActive: {
      borderColor: colors.selectedRing,
      backgroundColor: colors.selected,
    },
    chipPressed: {
      backgroundColor: colors.surface100,
    },
    label: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.surface500,
    },
    labelActive: {
      color: colors.selectedForeground,
    },
  }),
);
