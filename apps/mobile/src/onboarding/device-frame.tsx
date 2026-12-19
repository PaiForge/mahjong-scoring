import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { useContentWidth } from "../layout";
import { themed } from "../lib/use-theme";
import { hiddenFromAccessibility } from "../lib/accessibility-hidden";

/** 枠の線の太さ。端末の縁の絵なので、面の枠（1px）より太い */
const BEZEL = 3;

/** 枠の角の丸み（端末の角） */
const CORNER = 32;

/**
 * 画面の見本を入れる端末の枠
 * 端末の枠
 *
 * 紹介のスライドの下半分に置き、アプリの画面を縮めて見せる。枠の下辺は見せない —
 * 置き場所の下端（固定のフッターの上端）で切れ、画面が下へ続いて見える。枠は
 * 四辺とも同じ線で描き、下辺と下の角を置き場所の外へはみ出させて切る（下辺だけ
 * 線を 0 にすると、太さの違う辺が出会う上の角で線が欠ける）。
 *
 * 中身は実際の画面の本文と同じ幅（本文の列の幅。スマートフォンでは端末の幅）で組んでから、枠の内側の幅に合う倍率で
 * 縮める。枠の幅で組むと、部品が狭い画面用に折り返し、実際の画面と違う形になる。
 * 縮小は左上を軸にした `transform` で、レイアウトの大きさは変わらないので、
 * はみ出す分は枠で切る。
 *
 * 枠の幅は置き場所を組む側が計算して渡す（`width`）。枠を `onLayout` で測って
 * 倍率を決める形だと、`onLayout` が届かなかったとき、測れるまで描かない中身が
 * 空のまま残る。初めての起動では実際に届かないことがあった（`app/onboarding.tsx`
 * の `useTransitionStarted`）。幅はスライドの余白から決まるので、測る必要が無い。
 *
 * 見本は架空の値で描いた絵なので、押せず（`pointerEvents`）、読み上げにも載せない。
 * 線が 3px なのは端末の縁を描いているからで、面の枠は 1px という規則の対象ではない。
 *
 * @param title - 見本の画面の見出し（ヘッダーの中央に出す）
 * @param width - 枠の外側の幅（線を含む）。置き場所の幅と同じにする
 */
export function DeviceFrame({
  title,
  width,
  children,
}: {
  readonly title: string;
  readonly width: number;
  readonly children: ReactNode;
}) {
  const styles = useStyles();
  const screenWidth = useContentWidth();
  const innerWidth = width - 2 * BEZEL;
  const scale =
    innerWidth > 0 && screenWidth > 0 ? innerWidth / screenWidth : 0;
  return (
    <View
      style={styles.clip}
      pointerEvents="none"
      {...hiddenFromAccessibility()}
    >
      <View style={styles.frame}>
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

const useStyles = themed((colors) =>
  StyleSheet.create({
    clip: {
      flex: 1,
      overflow: "hidden",
    },
    frame: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      // 下辺と下の角を置き場所の外へ出す
      bottom: -(CORNER + BEZEL),
      borderWidth: BEZEL,
      borderColor: colors.surface800,
      borderRadius: CORNER,
      backgroundColor: colors.background,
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
  }),
);
