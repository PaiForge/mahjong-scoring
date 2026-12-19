import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { panelFrameStyle } from "../../lib/panel-styles";
import { themed } from "../../lib/use-theme";

/**
 * トレーニングの答え合わせの資料をまとめる面（web の `AnswerReviewPanel`）
 * 答え合わせ資料の面
 *
 * トレーニング・模試で止まっている間、盤面の末尾に出す「面子分解」の行と
 * 「内訳を確認」「点数表を確認」の入口を 1 枚の白い面（`panelFrameStyle`）に入れ、枠の線で「ここまでが
 * 読む資料」の境目を見せる（web と同じ）。web は直下に全幅の「次の問題へ」が
 * 続き、行を狙って下に落ちた指をボタンが受けないよう枠で隔てる。アプリの
 * 「次の問題へ」は画面の下端の帯にある（`TrainingShell`）。
 *
 * 中に置く内訳は `surface="sunken"` で沈める（白い枠を入れ子にしない。
 * `BreakdownPanel` 参照）。行の間に罫線は引かない — 面子分解を描かない手
 * （七対子・国士無双等）があり、子の有無をこの面からは知れないため
 * （web は `divide-y` が自動で省く）。上下の余白は行の当たり判定（44px）に
 * 4px を足すだけにして、閉じている間の丈を抑える。
 */
export function AnswerReviewPanel({
  children,
}: {
  readonly children: ReactNode;
}) {
  const styles = useStyles();
  return <View style={styles.panel}>{children}</View>;
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    panel: {
      ...panelFrameStyle(colors),
      paddingHorizontal: 12,
      paddingVertical: 4,
    },
  }),
);
