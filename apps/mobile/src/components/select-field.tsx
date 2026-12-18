import { useCallback, useState, type ReactNode } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { borderWidth, radius } from "../lib/theme";
import { themed, useTheme } from "../lib/use-theme";
import { BottomSheet } from "./bottom-sheet";
import { ChevronDownIcon } from "./icons/icons";
import { InsetRing } from "./inset-ring";

/** 選択肢 1 つ（値と表示名） */
interface SelectOption<TValue extends string | number> {
  readonly value: TValue;
  readonly label: string;
  /**
   * 表示名の前に置く絵（マイレコードの練習アイコン）。欄では選んだ選択肢のものを、
   * 一覧では選択肢ごとのものを出す（blindfold-chess の `SelectRow` と同じ）。
   * 1 つでも持つと一覧の表示名を左寄せにする — 絵の列と文字の頭をそろえるため
   */
  readonly leading?: ReactNode;
}

interface SelectFieldProps<TValue extends string | number> {
  readonly options: readonly SelectOption<TValue>[];
  /** 選択中の値（未選択は undefined） */
  readonly value: TValue | undefined;
  readonly onChange: (value: TValue) => void;
  /** 未選択時に欄へ出す文言。一覧の見出しにも使う */
  readonly placeholder: string;
  /** 読み上げ用の名前（可視ラベルを持てない欄。省略時は placeholder） */
  readonly accessibilityLabel?: string;
  readonly disabled?: boolean;
  /**
   * 欄の枠と地の上書き（回答直後の正誤の配色など）
   *
   * 指定中は無効時のグレーの地を付けない（付けたままだと上書きした地を
   * 塗り潰す。web の `getSelectClass` と同じ扱い）。
   */
  readonly frameStyle?: StyleProp<ViewStyle>;
  readonly testID?: string;
}

/**
 * 選択欄（web の `<select>` の代わり）
 * セレクト欄
 *
 * 押すと下からせり上がる一覧（{@link BottomSheet}）を開き、1 つ選ぶと閉じて
 * `onChange` を呼ぶ。
 * React Native には `<select>` が無く、OS ごとのピッカーは見た目も操作も
 * 揃わないため、アプリの部品で組む。欄の見た目は web の select と同じ
 * 1px の一段濃い灰の枠の面（`card`）。選択肢が絵（`leading`）を持つと、欄と一覧の
 * 表示名の前に出す。
 *
 * 一覧の選んだ行は淡い選択中の地（`selectedSubtle`）。ダークでは淡い地が面との
 * 差を持たないので `selectedRing` の内側の線を重ねる（web の選択肢一覧の
 * `dark:ring-selected-ring` と同じ）。ライトは地だけで足りるので線を引かない。
 */
export function SelectField<TValue extends string | number>({
  options,
  value,
  onChange,
  placeholder,
  accessibilityLabel,
  disabled = false,
  frameStyle,
  testID,
}: SelectFieldProps<TValue>) {
  const styles = useStyles();
  const { scheme, colors } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  const hasLeading = options.some((option) => option.leading !== undefined);

  const close = useCallback(() => setIsOpen(false), []);
  const handleSelect = useCallback(
    (next: TValue) => {
      setIsOpen(false);
      // `<select>` と同じく、選び直さなかったときは変更として届けない
      if (next !== value) onChange(next);
    },
    [onChange, value],
  );

  return (
    <>
      <Pressable
        onPress={() => setIsOpen(true)}
        disabled={disabled}
        accessibilityRole="combobox"
        accessibilityLabel={accessibilityLabel ?? placeholder}
        accessibilityValue={{ text: selected?.label }}
        accessibilityState={{ disabled, expanded: isOpen }}
        testID={testID}
        style={[
          styles.field,
          disabled && frameStyle === undefined && styles.fieldDisabled,
          frameStyle,
        ]}
      >
        <View style={styles.valueRow}>
          {selected?.leading}
          <Text
            style={[styles.value, selected === undefined && styles.placeholder]}
            numberOfLines={1}
          >
            {selected?.label ?? placeholder}
          </Text>
        </View>
        <ChevronDownIcon size={16} color={colors.surface500} />
      </Pressable>

      <BottomSheet
        isOpen={isOpen}
        onClose={close}
        title={accessibilityLabel ?? placeholder}
      >
        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listInner}
        >
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <Pressable
                key={option.value}
                onPress={() => handleSelect(option.value)}
                accessibilityRole="menuitem"
                accessibilityState={{ selected: isSelected }}
                testID={
                  testID === undefined
                    ? undefined
                    : `${testID}-option-${option.value}`
                }
                style={({ pressed }) => [
                  styles.option,
                  hasLeading && styles.optionWithLeading,
                  isSelected && styles.optionSelected,
                  pressed && styles.optionPressed,
                ]}
              >
                {option.leading}
                <Text
                  style={[
                    styles.optionText,
                    hasLeading && styles.optionTextWithLeading,
                    isSelected && styles.optionTextSelected,
                  ]}
                >
                  {option.label}
                </Text>
                {isSelected && scheme === "dark" && (
                  <InsetRing
                    color={colors.selectedRing}
                    borderRadius={radius.md}
                  />
                )}
              </Pressable>
            );
          })}
        </ScrollView>
      </BottomSheet>
    </>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    field: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 4,
      borderWidth: borderWidth.panel,
      borderColor: colors.surface400,
      borderRadius: radius.lg,
      backgroundColor: colors.card,
      paddingHorizontal: 8,
      paddingVertical: 12,
    },
    fieldDisabled: {
      backgroundColor: colors.surface100,
    },
    valueRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      flexShrink: 1,
      minWidth: 0,
    },
    value: {
      flexShrink: 1,
      fontSize: 14,
      color: colors.surface900,
    },
    placeholder: {
      color: colors.surface400,
    },
    list: {
      flexGrow: 0,
      flexShrink: 1,
    },
    listInner: {
      paddingBottom: 4,
    },
    option: {
      paddingVertical: 14,
      paddingHorizontal: 12,
      borderRadius: radius.md,
    },
    optionWithLeading: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 10,
    },
    optionSelected: {
      backgroundColor: colors.selectedSubtle,
    },
    optionPressed: {
      backgroundColor: colors.surface100,
    },
    optionText: {
      fontSize: 16,
      color: colors.surface900,
      textAlign: "center",
    },
    optionTextWithLeading: {
      flex: 1,
      textAlign: "left",
    },
    optionTextSelected: {
      fontWeight: "700",
      color: colors.foreground,
    },
  }),
);
