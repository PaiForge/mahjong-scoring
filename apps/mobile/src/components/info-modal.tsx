import type { ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { themed } from "../lib/use-theme";
import { BottomSheet } from "./bottom-sheet";

interface InfoModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly closeLabel: string;
  /** 本文。文字列なら段落として描く */
  readonly children: ReactNode;
  /** 本文の下に区切って置く補足（設定へのリンク等） */
  readonly footnote?: ReactNode;
}

/**
 * 説明のモーダル（web の `InfoModal`）
 *
 * 「?」から開く補足の説明。下からせり上がるシート（{@link BottomSheet}）で
 * 出し、本文が長いときはシートの中でスクロールする。
 *
 * 閉じる操作は見出しの右の × だけにする。web の `InfoModal` は下端にも
 * 「閉じる」ボタンを置くが、こちらはシートなので引き下げ・背景のタップで
 * 閉じられ、下端に全幅のボタンを置くと本文（語の意味・説明）より閉じるが
 * 目立つ。× は読み上げの「閉じる」も兼ねる（幕は読み上げ名を持てない）。
 */
export function InfoModal({
  isOpen,
  onClose,
  title,
  closeLabel,
  children,
  footnote,
}: InfoModalProps) {
  const styles = useStyles();
  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      closeLabel={closeLabel}
    >
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyInner}>
        {typeof children === "string" ? (
          <Text style={styles.text}>{children}</Text>
        ) : (
          children
        )}
      </ScrollView>
      {footnote !== undefined && (
        <View style={styles.footnote}>{footnote}</View>
      )}
    </BottomSheet>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    body: {
      flexGrow: 0,
      flexShrink: 1,
    },
    bodyInner: {
      paddingVertical: 4,
    },
    text: {
      fontSize: 15,
      lineHeight: 24,
      color: colors.surface700,
    },
    footnote: {
      borderTopWidth: 1,
      borderTopColor: colors.panel,
      paddingTop: 16,
    },
  }),
);
