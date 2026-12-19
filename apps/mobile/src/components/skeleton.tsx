import { useEffect, useState, type ReactNode } from "react";
import {
  AccessibilityInfo,
  Animated,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useTranslations } from "use-intl";

import { radius } from "../lib/theme";
import { themed } from "../lib/use-theme";

/** 明滅の片道の長さ（ミリ秒） */
const PULSE_MS = 800;
/** 明滅の薄い側の不透明度 */
const PULSE_MIN_OPACITY = 0.45;

/**
 * 読み込み中の枠（スケルトン）
 * スケルトン枠
 *
 * サーバーから読む節が、読み終えるまで同じ大きさの灰色の形を出しておくための
 * 入れ物。中身が読めた瞬間に節が現れて下の節を押し下げる（レイアウトのずれ）
 * のを防ぐ。中の形は {@link SkeletonBlock} / {@link SkeletonText} で、本物の
 * 部品と同じ寸法の決め方（余白・文字の大きさ・`AutoScale`）で組み、読み終えた
 * ときに高さが変わらないようにする。
 *
 * 画面全体を読む画面（一覧・詳細）の中央の回るアイコン（`LoadingIndicator`）の
 * 置き換えではない — そちらは画面ごと入れ替わるので下を押し下げない。
 *
 * 読み上げでは「読み込み中」の 1 要素にまとめ、中の形は読ませない。全体を
 * 1 つの明滅で薄くし（形ごとに明滅を持たせると位相がずれる）、視差効果を
 * 減らす設定の端末では明滅させない。
 */
export function SkeletonGroup({
  children,
  style,
  testID,
}: {
  readonly children: ReactNode;
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
}) {
  const t = useTranslations("common");
  const opacity = usePulse();
  return (
    <Animated.View
      testID={testID}
      accessible
      accessibilityLabel={t("loading")}
      accessibilityRole="progressbar"
      style={[style, { opacity }]}
    >
      {children}
    </Animated.View>
  );
}

/** 灰色の面（画像・ボタン・チップの代わり）。大きさは `style` で渡す */
export function SkeletonBlock({
  style,
  children,
}: {
  readonly style?: StyleProp<ViewStyle>;
  readonly children?: ReactNode;
}) {
  const styles = useStyles();
  return <View style={[styles.block, style]}>{children}</View>;
}

/**
 * 文字 1 行ぶんの灰色の帯
 *
 * 高さは本物の文字と同じ `fontSize` / `lineHeight` / `fontWeight` の見えない
 * 文字で決める（OS の既定の行の高さを数で持たない）。幅は `width` で渡す。
 */
export function SkeletonText({
  fontSize,
  lineHeight,
  fontWeight,
  width,
  style,
}: {
  readonly fontSize: number;
  readonly lineHeight?: number;
  readonly fontWeight?: "400" | "500" | "600" | "700";
  readonly width: ViewStyle["width"];
  readonly style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  return (
    <View style={[styles.line, { width }, style]}>
      <Text style={[styles.hiddenText, { fontSize, lineHeight, fontWeight }]}>
        {" "}
      </Text>
    </View>
  );
}

/** 明滅の不透明度。視差効果を減らす設定なら 1 のまま */
function usePulse(): Animated.Value {
  const [opacity] = useState(() => new Animated.Value(1));
  const reduceMotion = useReduceMotion();
  useEffect(() => {
    if (reduceMotion !== false) {
      opacity.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: PULSE_MIN_OPACITY,
          duration: PULSE_MS,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: PULSE_MS,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduceMotion]);
  return opacity;
}

/** 視差効果を減らす設定か。読み終えるまでは undefined（明滅させない） */
function useReduceMotion(): boolean | undefined {
  const [enabled, setEnabled] = useState<boolean>();
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (active) setEnabled(value);
    });
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setEnabled,
    );
    return () => {
      active = false;
      sub.remove();
    };
  }, []);
  return enabled;
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    block: {
      backgroundColor: colors.surface200,
      borderRadius: radius.lg,
    },
    line: {
      backgroundColor: colors.surface200,
      borderRadius: radius.sm,
    },
    hiddenText: {
      color: "transparent",
    },
  }),
);
