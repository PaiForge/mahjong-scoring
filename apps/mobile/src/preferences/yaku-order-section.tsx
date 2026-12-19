import { useCallback, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import { useYakuOrderEditor } from "@mahjong-scoring/features/settings/use-yaku-order-editor";
import { useYakuLabel } from "@mahjong-scoring/features/yaku/use-yaku-options";

import { Button } from "../components/button";
import { ConfirmationModal } from "../components/confirmation-modal";
import { Divider } from "../components/divider";
import {
  ChevronDownIcon,
  ChevronUpIcon,
  LockClosedIcon,
  LockOpenIcon,
} from "../components/icons/icons";
import { showToast } from "../components/toast";
import { borderWidth, radius } from "../lib/theme";
import { themed, useColors } from "../lib/use-theme";
import { useLiveRegion } from "../hooks/use-live-region";
import { useYakuOrder, useYakuOrderStore } from "../hooks/use-yaku-order-store";

/** 並びの index 番目を 1 つ上（-1）か下（+1）の役と入れ替える */
function swapAdjacent(
  order: readonly string[],
  index: number,
  direction: -1 | 1,
): readonly string[] {
  const target = index + direction;
  if (target < 0 || target >= order.length) return order;
  const next = [...order];
  const moving = next[index];
  const other = next[target];
  if (moving === undefined || other === undefined) return order;
  next[index] = other;
  next[target] = moving;
  return next;
}

interface YakuOrderRowProps {
  readonly label: string;
  readonly position: number;
  /** 解錠中だけ上下の操作を出す */
  readonly sortable: boolean;
  readonly isFirst: boolean;
  readonly isLast: boolean;
  readonly onMove: (direction: -1 | 1) => void;
  readonly moveUpLabel: string;
  readonly moveDownLabel: string;
}

/** 並び替えできる 1 行（役の並び順の行） */
function YakuOrderRow({
  label,
  position,
  sortable,
  isFirst,
  isLast,
  onMove,
  moveUpLabel,
  moveDownLabel,
}: YakuOrderRowProps) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Text style={styles.position}>{position}</Text>
      <Text style={styles.label}>{label}</Text>
      {sortable && (
        <View style={styles.moveButtons}>
          <MoveButton
            onPress={() => onMove(-1)}
            disabled={isFirst}
            accessibilityLabel={`${label} — ${moveUpLabel}`}
            direction="up"
          />
          <MoveButton
            onPress={() => onMove(1)}
            disabled={isLast}
            accessibilityLabel={`${label} — ${moveDownLabel}`}
            direction="down"
          />
        </View>
      )}
    </View>
  );
}

/** 1 つ上・下へ動かす小さなボタン（44px の指の的を保つ） */
function MoveButton({
  onPress,
  disabled,
  accessibilityLabel,
  direction,
}: {
  readonly onPress: () => void;
  readonly disabled: boolean;
  readonly accessibilityLabel: string;
  readonly direction: "up" | "down";
}) {
  const styles = useStyles();
  const colors = useColors();
  const color = disabled ? colors.surface200 : colors.surface500;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.moveButton,
        pressed && styles.moveButtonPressed,
      ]}
    >
      {direction === "up" ? (
        <ChevronUpIcon size={18} color={color} />
      ) : (
        <ChevronDownIcon size={18} color={color} />
      )}
    </Pressable>
  );
}

interface YakuOrderSectionProps {
  /**
   * 鍵と保存の帯の描画を外へ渡す。帯は 36 行の上に追従させるため、
   * 画面のスクロールの直接の子として置く必要がある（`stickyHeaderIndices`）。
   */
  readonly renderLayout: (parts: YakuOrderSectionParts) => ReactNode;
}

/** 役の並び順の画面を組む部品 */
interface YakuOrderSectionParts {
  readonly description: ReactNode;
  readonly toolbar: ReactNode;
  readonly list: ReactNode;
  readonly footer: ReactNode;
}

/**
 * 役の並び順設定セクション（web の `YakuOrderSection`）
 *
 * 役の選択練習と点数計算練習の選択肢の並びを、よく使う順に並び替える。
 * 出題内容も正解判定も変わらない。
 *
 * web はつまみのドラッグ（dnd-kit）で並び替えるが、モバイルは依存を増やさず
 * 各行の ▲ ▼ で 1 つずつ動かす。施錠・下書き・保存・既定に戻すの流れは web と同じ
 * （{@link useYakuOrderEditor}）で、施錠中は読むだけの一覧に戻し、解錠したときだけ
 * ▲ ▼ を出す（触っただけで並びが変わるのを防ぐ）。保存・既定に戻したことは web と同じく
 * トーストで知らせる。行に手牌の例示や翻数の補足を付けないのも web と同じ理由による。
 */
export function YakuOrderSection({ renderLayout }: YakuOrderSectionProps) {
  const styles = useStyles();
  const colors = useColors();
  const editingTone = useEditingTone();
  const t = useTranslations("settings.yakuOrder");
  const savedOrder = useYakuOrder();
  const labelOf = useYakuLabel();
  const setOrder = useYakuOrderStore((s) => s.setOrder);
  const resetOrder = useYakuOrderStore((s) => s.reset);

  const editor = useYakuOrderEditor({
    savedOrder,
    setOrder,
    resetOrder,
    onSave: () => showToast(t("savedToast"), "success"),
    onReset: () => showToast(t("resetToast"), "success"),
  });
  const { isEditing, order: items, updateDraft } = editor;

  const handleMove = useCallback(
    (index: number, direction: -1 | 1) => {
      updateDraft((current) => swapAdjacent(current, index, direction));
    },
    [updateDraft],
  );

  const toolbarLabel = isEditing ? t("editingLabel") : t("lockedLabel");
  // 常に出ているラベルなので、開いただけでは読ませず、鍵を切り替えたときだけ読む
  const toolbarLabelLiveRegion = useLiveRegion(toolbarLabel, {
    announceOnMount: false,
  });

  const description = (
    <Text style={styles.description}>{t("description")}</Text>
  );

  const toolbar = (
    <View style={styles.toolbarWrap}>
      <View
        style={[
          styles.toolbar,
          isEditing ? styles.toolbarEditing : styles.toolbarLocked,
        ]}
      >
        <Pressable
          onPress={editor.toggleLock}
          accessibilityRole="button"
          accessibilityLabel={isEditing ? t("lockAria") : t("unlockAria")}
          accessibilityState={{ selected: isEditing }}
          style={styles.lockButton}
        >
          {isEditing ? (
            <LockOpenIcon size={20} color={editingTone.icon} />
          ) : (
            <LockClosedIcon size={20} color={colors.surface500} />
          )}
        </Pressable>
        <Text
          style={[styles.toolbarLabel, isEditing && styles.toolbarLabelEditing]}
          {...toolbarLabelLiveRegion}
        >
          {toolbarLabel}
        </Text>
        {isEditing && (
          <>
            <Button variant="neutral" size="sm" onPress={editor.requestDiscard}>
              {t("cancel")}
            </Button>
            <Button variant="primary" size="sm" onPress={editor.save}>
              {t("save")}
            </Button>
          </>
        )}
      </View>
    </View>
  );

  const list = (
    <View style={styles.list}>
      {items.map((name, index) => (
        <View key={name}>
          {index > 0 && <Divider tone="row" />}
          <YakuOrderRow
            label={labelOf(name)}
            position={index + 1}
            sortable={isEditing}
            isFirst={index === 0}
            isLast={index === items.length - 1}
            onMove={(direction) => handleMove(index, direction)}
            moveUpLabel={t("moveUpAria")}
            moveDownLabel={t("moveDownAria")}
          />
        </View>
      ))}
    </View>
  );

  const footer = (
    <View style={styles.footer}>
      <Button
        variant="neutral"
        size="sm"
        onPress={editor.requestReset}
        disabled={!editor.canResetToDefault}
      >
        {t("reset")}
      </Button>

      <ConfirmationModal
        isOpen={editor.isResetConfirmOpen}
        onClose={editor.cancelReset}
        onConfirm={editor.confirmReset}
        title={t("resetTitle")}
        confirmText={t("resetConfirm")}
        cancelText={t("resetCancel")}
        confirmVariant="danger"
      />

      <ConfirmationModal
        isOpen={editor.isDiscardConfirmOpen}
        onClose={editor.cancelDiscard}
        onConfirm={editor.confirmDiscard}
        title={t("discardTitle")}
        message={t("discardMessage")}
        confirmText={t("discardConfirm")}
        cancelText={t("discardCancel")}
        confirmVariant="danger"
      />
    </View>
  );

  return renderLayout({ description, toolbar, list, footer });
}

/**
 * 編集中の鍵の記号の色。ライトは `warning`、ダークは帯の地（amber-950）の上で読める
 * 同じ色相の明るい段（web の `dark:text-amber-300`）。「編集中」の文字は
 * `toolbarLabelEditing`（ダークは web の `dark:text-amber-200` = ダークの `warningStrong`）
 */
const useEditingTone = themed((colors, scheme) => ({
  icon: scheme === "dark" ? colors.amber300 : colors.warning,
}));

const useStyles = themed((colors, scheme) =>
  StyleSheet.create({
    description: {
      fontSize: 14,
      lineHeight: 22,
      color: colors.surface600,
    },
    toolbarWrap: {
      gap: 8,
      // 追従中に下の行が透けないよう、帯の外側も白で塗る
      backgroundColor: colors.card,
      paddingVertical: 4,
    },
    toolbar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      borderWidth: borderWidth.panel,
      borderRadius: radius.lg,
      paddingHorizontal: 8,
      paddingVertical: 8,
    },
    toolbarLocked: {
      borderColor: "transparent",
      backgroundColor: colors.surface100,
    },
    toolbarEditing: {
      borderColor: colors.amber500,
      // ダークは同じ色相の暗い段（web の `dark:bg-amber-950`）
      backgroundColor: scheme === "dark" ? colors.amber950 : colors.amber50,
    },
    lockButton: {
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radius.md,
    },
    toolbarLabel: {
      flex: 1,
      fontSize: 14,
      color: colors.surface600,
    },
    toolbarLabelEditing: {
      fontWeight: "700",
      color: scheme === "dark" ? colors.warningStrong : colors.warning,
    },
    list: {
      borderWidth: 1,
      borderColor: colors.panel,
      borderRadius: radius.panel,
      backgroundColor: colors.card,
      overflow: "hidden",
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 16,
      minHeight: 46,
    },
    position: {
      width: 24,
      textAlign: "right",
      fontSize: 12,
      fontVariant: ["tabular-nums"],
      color: colors.surface400,
    },
    label: {
      flex: 1,
      fontSize: 14,
      color: colors.surface900,
      paddingVertical: 12,
    },
    moveButtons: {
      flexDirection: "row",
      marginRight: -8,
    },
    moveButton: {
      width: 40,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radius.md,
    },
    moveButtonPressed: {
      backgroundColor: colors.surface100,
    },
    footer: {
      flexDirection: "row",
      justifyContent: "flex-end",
    },
  }),
);
