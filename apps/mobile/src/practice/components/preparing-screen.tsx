import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useTranslations } from "use-intl";
import {
  practiceMenuBySlug,
  type PracticeMenuSlug,
} from "@mahjong-scoring/features/practice-menu-types";

import { Screen } from "../../components/screen";
import { useColors } from "../../lib/use-theme";

/**
 * 練習を始める前の準備中の画面
 * 練習準備中画面
 *
 * 練習名の見出しと閉じるボタンだけを持ち、中央で待つ。記録付きチャレンジの
 * アカウントとサーバーの確認、手牌の見せ方の準備が終わるまでの間に出す。
 * 無限訓練（和了形・聴牌形の点数計算）は盤面の読み込み中の形を出す
 * `EndlessBoardPreparingScreen` を使う。
 */
export function PreparingScreen({ slug }: { readonly slug: PracticeMenuSlug }) {
  const colors = useColors();
  const t = useTranslations(practiceMenuBySlug(slug).namespace);
  return (
    <Screen title={t("title")} back backIcon="close">
      <View style={styles.center}>
        <ActivityIndicator color={colors.action} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    paddingVertical: 48,
    alignItems: "center",
  },
});
