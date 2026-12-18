import type { JudgementVerdict } from "@mahjong-scoring/features/results/result-schemas";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { themed } from "../../lib/use-theme";

const MARK_PATHS: Readonly<Record<JudgementVerdict, string>> = {
  correct: "M5 13l4 4L19 7",
  incorrect: "M6 6l12 12M18 6L6 18",
};

const useInlineColor = themed(
  (colors): Readonly<Record<JudgementVerdict, string>> => ({
    correct: colors.success,
    incorrect: colors.destructive,
  }),
);

const useBadge = themed(
  (colors): Readonly<Record<JudgementVerdict, { bg: string; fg: string }>> => ({
    correct: { bg: colors.successSubtle, fg: colors.successStrong },
    incorrect: { bg: colors.destructiveSubtle, fg: colors.destructiveStrong },
  }),
);

/** 丸い枠の内側の余白（`badge` は正誤カウンタ、`compactBadge` は行の中） */
const BADGE_PADDING = { badge: 8, compactBadge: 3 } as const;

interface JudgementMarkProps {
  readonly verdict: JudgementVerdict;
  /**
   * `badge` は丸い枠付き（正誤カウンタ）、`compactBadge` はその縮小版で、
   * 答え合わせの値や結果一覧の見出しのように文字の行に添える。`inline` は
   * 枠の無い印
   */
  readonly variant?: "inline" | "badge" | "compactBadge";
  readonly size?: number;
  readonly accessibilityLabel?: string;
}

/**
 * 正誤の印（✓ / ✗）
 * 正誤マーク
 *
 * web の `JudgementMark` と同じ path・同じ配色。
 *
 * 答え合わせの「あなたの回答」と結果一覧の見出しは、盤面の下の正誤カウンタと
 * 同じ丸い枠の印（`compactBadge`）にする。同じ「正解 / 不正解」を画面の中で
 * 2 通りの見た目で描かないため。行の文字に並べるので枠は縮め、色は枠が持つ
 * （添える文字は枠の印と同じ濃い緑・赤にし、明るい色を二重に塗らない）。
 */
export function JudgementMark({
  verdict,
  variant = "inline",
  size = 16,
  accessibilityLabel,
}: JudgementMarkProps) {
  const inlineColor = useInlineColor();
  const badge = useBadge();
  const color = variant === "inline" ? inlineColor[verdict] : badge[verdict].fg;
  const svg = (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Path d={MARK_PATHS[verdict]} />
    </Svg>
  );
  return (
    <View
      accessible={accessibilityLabel !== undefined}
      accessibilityLabel={accessibilityLabel}
      style={
        variant === "inline"
          ? undefined
          : {
              borderRadius: 9999,
              padding: BADGE_PADDING[variant],
              backgroundColor: badge[verdict].bg,
            }
      }
    >
      {svg}
    </View>
  );
}
