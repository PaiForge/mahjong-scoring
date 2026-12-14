import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { Button } from "./button";

/** 帯に並べるボタン 1 つ分 */
export interface FooterPairButton {
  readonly label: string;
  readonly onPress: () => void;
  readonly icon?: ReactNode;
  readonly testID?: string;
}

/**
 * 下端の帯に主従 2 つのボタンを 1 行に並べる
 * 帯の 2 ボタン
 *
 * `Screen` の `footer` に渡す。帯に置くのは主操作 1 つが原則（`FooterAction`）で、
 * これは「主操作の手前に、同じ重みで選び直す道がある」画面だけが使う:
 * 説明画面の「トレーニング / チャレンジ」、結果画面の「設定を変更 / もう一度」・
 * 「もう一度 / 道場に戻る」。片方を本文に置くと、スクロールで画面の外へ流れて
 * 二択が同じ場所で選べなくなる。
 *
 * 右に主（緑の塗り）、左に従（白地）。主操作を利き手の親指に近い右に置き、
 * 主従は塗りだけで示す — 2 つは等幅で、幅に差を付けると狭い方が文字に詰まって
 * 見える。ラベルは半分の幅に収まる短さにする（320pt 幅の端末で 1 行に入る
 * 6 文字前後。「設定を変更する」ではなく「設定を変更」）。
 */
export function FooterButtonPair({
  secondary,
  primary,
}: {
  readonly secondary: FooterPairButton;
  readonly primary: FooterPairButton;
}) {
  return (
    <View style={styles.row}>
      <Button
        variant="secondary"
        size="lg"
        style={styles.half}
        icon={secondary.icon}
        onPress={secondary.onPress}
        testID={secondary.testID}
      >
        {secondary.label}
      </Button>
      <Button
        size="lg"
        style={styles.half}
        icon={primary.icon}
        onPress={primary.onPress}
        testID={primary.testID}
      >
        {primary.label}
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 8,
  },
  // 2 つのボタンで行を等分する（文字の幅に依らない）
  half: {
    flex: 1,
    flexBasis: 0,
  },
});
