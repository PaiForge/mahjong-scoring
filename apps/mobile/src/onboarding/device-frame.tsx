import { useState, type ReactNode } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";

import { colors } from "../lib/theme";

/** 枠の線の太さ。端末の縁の絵なので、面の枠（1px）より太い */
const BEZEL = 3;

/** 枠の上の角の丸み（端末の角） */
const CORNER = 32;

/**
 * 画面の見本を入れる端末の枠
 * 端末の枠
 *
 * 紹介のスライドの下半分に置き、アプリの画面を縮めて見せる。枠は上と左右だけを
 * 描き、下は閉じない — 置き場所の下端（固定のフッターの上端）で切れ、画面が
 * 下へ続いて見える。
 *
 * 中身は実際の画面と同じ幅（端末の幅）で組んでから、枠の内側の幅に合う倍率で
 * 縮める。枠の幅で組むと、部品が狭い画面用に折り返し、実際の画面と違う形になる。
 * 縮小は左上を軸にした `transform` で、レイアウトの大きさは変わらないので、
 * はみ出す分は枠で切る。
 *
 * 見本は架空の値で描いた絵なので、押せず（`pointerEvents`）、読み上げにも載せない。
 * 線が 3px なのは端末の縁を描いているからで、面の枠は 1px という規則の対象ではない。
 *
 * @param title - 見本の画面の見出し（ヘッダーの中央に出す）
 */
export function DeviceFrame({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  const { width: screenWidth } = useWindowDimensions();
  const [innerWidth, setInnerWidth] = useState(0);
  const scale = innerWidth > 0 ? innerWidth / screenWidth : 0;
  return (
    <View
      style={styles.frame}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View
        style={styles.viewport}
        onLayout={(event) => setInnerWidth(event.nativeEvent.layout.width)}
      >
        {scale > 0 && (
          <View
            style={[
              styles.screen,
              { width: screenWidth, transform: [{ scale }] },
            ]}
          >
            <View style={styles.header}>
              <Text style={styles.title} numberOfLines={1}>
                {title}
              </Text>
            </View>
            <View style={styles.body}>{children}</View>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    flex: 1,
    borderWidth: BEZEL,
    borderBottomWidth: 0,
    borderColor: colors.surface800,
    borderTopLeftRadius: CORNER,
    borderTopRightRadius: CORNER,
    backgroundColor: colors.background,
    overflow: "hidden",
  },
  viewport: {
    flex: 1,
    overflow: "hidden",
  },
  screen: {
    transformOrigin: "top left",
  },
  header: {
    // 端末の角の丸みの内側に見出しを収める分だけ上を空ける
    paddingTop: 28,
    paddingBottom: 12,
    paddingHorizontal: 16,
    alignItems: "center",
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.panel,
  },
  title: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.foreground,
  },
  body: {
    // 実際の画面の本文の余白（`Screen` の左右 16・上 20）
    paddingHorizontal: 16,
    paddingTop: 20,
  },
});
