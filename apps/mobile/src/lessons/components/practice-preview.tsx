import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { panelFrameStyle } from "../../lib/panel-styles";
import { themed } from "../../lib/use-theme";
import { GuideFigure } from "./guide-figure";
import { hiddenFromAccessibility } from "../../lib/accessibility-hidden";

/**
 * 練習画面のプレビュー（web の `PracticePreview`）
 *
 * 本文で説明したことを、実際の練習の盤面で見せる図。実物のコンポーネントを
 * 描くため、練習の画面を直せば勝手に追従する。
 *
 * 図の中はタッチを通さず（`pointerEvents="none"`）、読み上げからも外す。
 * 盤面の選択肢は見た目だけで答えを受け付けないため。何の画面かは
 * キャプションが言葉で伝え、練習へのリンクもそこに置く。
 */
export function PracticePreview({
  caption,
  children,
}: {
  /** 図の下に添える説明（どの練習の、どんな画面か） */
  readonly caption: ReactNode;
  /** 練習の盤面 */
  readonly children: ReactNode;
}) {
  const styles = useStyles();
  return (
    <GuideFigure caption={caption}>
      <View
        pointerEvents="none"
        {...hiddenFromAccessibility()}
        style={styles.frame}
      >
        {children}
      </View>
    </GuideFigure>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    frame: {
      ...panelFrameStyle(colors),
      backgroundColor: colors.surface50,
      padding: 16,
    },
  }),
);
