import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import type { TableFormat } from "@mahjong-scoring/core";
import { useTableFormatOptions } from "@mahjong-scoring/features/sanma/use-table-format-options";

import { BottomSheet } from "../components/bottom-sheet";
import { Chip } from "../components/chip";
import { HeaderIconButton } from "../components/header-action";
import { CheckIcon } from "../components/icons/icons";
import { InsetRing } from "../components/inset-ring";
import { useTableMode, useTableModeStore } from "../hooks/use-table-mode";
import { borderWidth, radius } from "../lib/theme";
import { themed, useColors } from "../lib/use-theme";

/**
 * 今が三麻であることを示す「三麻」の札（ホーム以外のタブの `titleAction`）
 * 三麻の札
 *
 * 三麻のあいだだけヘッダー右に出し、押すと下端のシートでその場で四麻に戻せる。
 * 四麻のあいだは何も出さない — 四麻だけを使う人の画面は、三麻に対応する前と
 * 変わらない。ホームには切り替えそのもの（`TableModeSwitch`）があるので置かない。
 *
 * シートは四麻でも木に残す。札と一緒に外すと、シートで四麻を選んだ瞬間に、閉じる
 * 途中のシートが木から消える。
 */
export function TableModeBadge() {
  const t = useTranslations("common");
  const { tableFormat } = useTableMode();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      {tableFormat === "sanma" && (
        <HeaderIconButton
          testID="table-mode-badge"
          label={t("tableFormat.change", { format: t("sanma.badge") })}
          onPress={() => setIsOpen(true)}
          element={
            <Chip tone="primary" fixedTextSize>
              {t("tableFormat.short.sanma")}
            </Chip>
          }
        />
      )}
      <TableModeSheet isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </>
  );
}

/** 対局の形式を選ぶシート。選ぶと閉じる */
function TableModeSheet({
  isOpen,
  onClose,
}: {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}) {
  const styles = useStyles();
  const colors = useColors();
  const t = useTranslations("common");
  const { tableFormat } = useTableMode();
  const setTableFormat = useTableModeStore((s) => s.setTableFormat);
  const { formatOptions } = useTableFormatOptions();

  const choose = (value: TableFormat) => {
    setTableFormat(value);
    onClose();
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={t("tableFormat.title")}
      closeLabel={t("close")}
    >
      <View style={styles.body}>
        <View
          style={styles.options}
          accessibilityRole="radiogroup"
          accessibilityLabel={t("tableFormat.title")}
        >
          {formatOptions.map(({ value, label }) => {
            const isSelected = value === tableFormat;
            return (
              <Pressable
                key={value}
                testID={`table-mode-sheet-${value}`}
                onPress={() => choose(value)}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
                style={({ pressed }) => [
                  styles.option,
                  pressed && styles.optionPressed,
                ]}
              >
                <View>
                  <Text style={styles.label}>{label}</Text>
                  <Text style={styles.description}>
                    {/* 完成形のキーの例: common.tableFormat.long.sanma */}
                    {t(`tableFormat.long.${value}`)}
                  </Text>
                </View>
                {isSelected && (
                  <>
                    <CheckIcon size={20} color={colors.selectedRing} />
                    <InsetRing
                      color={colors.selectedRing}
                      borderRadius={radius.panel}
                    />
                  </>
                )}
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.note}>{t("tableFormat.switchNote")}</Text>
      </View>
    </BottomSheet>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    body: {
      gap: 12,
      paddingBottom: 8,
    },
    options: {
      gap: 8,
    },
    option: {
      minHeight: 60,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderWidth: borderWidth.panel,
      borderColor: colors.panel,
      borderRadius: radius.panel,
      backgroundColor: colors.card,
    },
    optionPressed: {
      backgroundColor: colors.surface50,
    },
    label: {
      fontSize: 16,
      lineHeight: 22,
      fontWeight: "700",
      color: colors.surface900,
    },
    description: {
      fontSize: 13,
      lineHeight: 18,
      color: colors.surface500,
    },
    note: {
      fontSize: 13,
      lineHeight: 20,
      color: colors.surface500,
    },
  }),
);
