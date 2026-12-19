import { createContext, use, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { useLiveRegion } from "../../hooks/use-live-region";
import { hiddenFromAccessibility } from "../../lib/accessibility-hidden";
import { themed } from "../../lib/use-theme";

/** 開始前のカウントダウンの値。数えていないとき（トレーニング・始まった後）は null */
const CountdownContext = createContext<number | null>(null);

/** チャレンジの枠（`ChallengeShell`）が盤面へカウントダウンの値を渡す */
export function CountdownProvider({
  value,
  children,
}: {
  readonly value: number | null;
  readonly children: ReactNode;
}) {
  return <CountdownContext value={value}>{children}</CountdownContext>;
}

/**
 * 開始前のカウントダウンで問題だけを隠す覆い
 * カウントダウンの覆い
 *
 * 隠すのは時計が動く前に読ませたくない問題そのもの（手牌・役名・面子等）
 * だけにし、「〜を選択してください」の問いや回答欄は見せたままにする。
 * 回答欄はカウントダウン中に押せないよう、盤面の側で disabled にする。
 *
 * 子は消さずに透明にして場所を取らせ、数え終わって問題が現れる瞬間に
 * 盤面の丈を変えない。数字は子の場所の真ん中に、枠を付けずに置く
 * （チェスの練習と同じく、問題が出る場所に数を出す）。
 *
 * 1 つの盤面で問題が何か所かに分かれるとき（手牌と面子の一覧等）は、
 * 主な 1 か所だけに数字を出し、残りは `showValue={false}` で隠すだけにする。
 *
 * トレーニングのように `CountdownProvider` の外では子をそのまま描く。
 *
 * 透明にする view は `collapsable={false}` で常にネイティブの view を持たせる
 * （`apps/mobile/CLAUDE.md` の `Modal` と平坦化の決まり）。
 */
export function CountdownCover({
  children,
  showValue = true,
}: {
  readonly children: ReactNode;
  readonly showValue?: boolean;
}) {
  const styles = useStyles();
  const value = use(CountdownContext);
  const isCovering = value !== null && value > 0;
  const liveRegion = useLiveRegion(
    isCovering && showValue ? String(value) : undefined,
  );

  return (
    <View collapsable={false}>
      <View
        collapsable={false}
        style={isCovering ? styles.hidden : undefined}
        pointerEvents={isCovering ? "none" : "auto"}
        {...hiddenFromAccessibility(isCovering)}
      >
        {children}
      </View>
      {isCovering && showValue && (
        <View style={styles.overlay} pointerEvents="none" {...liveRegion}>
          <Text style={styles.value}>{value}</Text>
        </View>
      )}
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    hidden: {
      opacity: 0,
    },
    overlay: {
      ...StyleSheet.absoluteFill,
      alignItems: "center",
      justifyContent: "center",
    },
    value: {
      fontSize: 44,
      fontWeight: "700",
      color: colors.action,
      fontVariant: ["tabular-nums"],
    },
  }),
);
