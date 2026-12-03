import { useTranslations } from "use-intl";

import { Button } from "../../components/button";

/**
 * 無限訓練の答え合わせの「次の問題へ」
 * 次の問題へボタン
 *
 * 和了形・聴牌形の点数計算の盤面が、答え合わせの間だけ `Screen` の `footer`
 * （画面の下端の帯）に置く。結果表・内訳を読み進めても常に押せる。
 */
export function EndlessNextButton({
  onPress,
  disabled = false,
}: {
  readonly onPress: () => void;
  /** 次の問題を出せるかの確認（回数制限）の最中 */
  readonly disabled?: boolean;
}) {
  const t = useTranslations("agariScore");
  return (
    <Button
      size="lg"
      fullWidth
      onPress={onPress}
      disabled={disabled}
      testID="endless-next"
    >
      {t("result.next")}
    </Button>
  );
}
