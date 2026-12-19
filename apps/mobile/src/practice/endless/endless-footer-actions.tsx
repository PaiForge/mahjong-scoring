import { StyleSheet, View } from "react-native";
import { useTranslations } from "use-intl";

import { TextLink } from "../../components/text-link";
import { hiddenFromAccessibility } from "../../lib/accessibility-hidden";

/**
 * 無限訓練の盤面の下端の操作（web の `PracticeFooterActions`）
 * 訓練フッター操作
 *
 * トレーニングと同じく、カウンタの下に「わからない」→「終了する」の順で
 * 縦に並べる。答え合わせでは「わからない」を出さない（押せる場面が無い）。
 * web は薄くして残し「終了する」の位置を保つが、アプリは答え合わせの主操作
 * （「次の問題へ」）を下端の帯に固定するので、本文の末尾の位置は保たなくてよい。
 */
export function EndlessFooterActions({
  onReveal,
  answered,
  revealDisabled,
  onExit,
}: {
  readonly onReveal: () => void;
  /** 答え合わせの最中。「わからない」を出さない */
  readonly answered: boolean;
  /** 問題がまだ無い。「わからない」を薄くして押せなくする */
  readonly revealDisabled: boolean;
  readonly onExit: () => void;
}) {
  const tt = useTranslations("training");
  return (
    <View style={styles.actions}>
      {!answered && (
        <View
          style={revealDisabled && styles.disabled}
          pointerEvents={revealDisabled ? "none" : "auto"}
          {...hiddenFromAccessibility(revealDisabled)}
        >
          <TextLink onPress={onReveal}>{tt("revealButton")}</TextLink>
        </View>
      )}
      <TextLink onPress={onExit}>{tt("exitButton")}</TextLink>
    </View>
  );
}

const styles = StyleSheet.create({
  actions: {
    alignItems: "center",
    gap: 20,
  },
  disabled: {
    opacity: 0.5,
  },
});
