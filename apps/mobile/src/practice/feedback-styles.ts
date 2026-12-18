import type { ViewStyle } from "react-native";
import {
  type ChoiceFeedbackTone,
  type FrameFeedbackTone,
  choiceFeedbackTone,
  frameFeedbackTone,
} from "@mahjong-scoring/features/practice/feedback-tone";

import { type Palette, PALETTES } from "../lib/theme";

/**
 * パレットごとに表を 1 つだけ作って覚える。同じ外観では同じスタイルの物を返し、
 * 描画のたびに作り直さない
 */
function perPalette<T extends object>(
  build: (colors: Palette) => T,
): (colors: Palette) => T {
  const cache = new WeakMap<Palette, T>();
  return (colors) => {
    const cached = cache.get(colors);
    if (cached !== undefined) return cached;
    const built = build(colors);
    cache.set(colors, built);
    return built;
  };
}

/** 盤面の枠のトーン → 枠と地の色（待機中の地は面の `card`） */
function frameStyles(
  colors: Palette,
): Readonly<Record<FrameFeedbackTone, ViewStyle>> {
  return {
    idle: { borderColor: colors.panel, backgroundColor: colors.card },
    correct: {
      borderColor: colors.success,
      backgroundColor: colors.successSubtle,
    },
    wrong: {
      borderColor: colors.destructive,
      backgroundColor: colors.destructiveSubtle,
    },
  };
}

const frameStylesFor = perPalette(frameStyles);

/**
 * 盤面の枠の正誤配色（web の `getFeedbackBorderClass`）
 * フィードバック枠スタイル
 *
 * 状態の判定は `frameFeedbackTone`（web と共通）。
 *
 * @param colors 今の外観のパレット（`useColors()`）。省略するとライト
 */
export function feedbackFrameStyle(
  showFeedback: boolean,
  lastAnswerCorrect: boolean | undefined,
  colors: Palette = PALETTES.light,
): ViewStyle {
  return frameStylesFor(colors)[
    frameFeedbackTone(showFeedback, lastAnswerCorrect)
  ];
}

/**
 * 選択肢のトーン → 枠と地の色
 *
 * 待機中の枠はフォーム部品と同じ一段濃い灰。採点待ちは正誤のどちらとも
 * 読めない灰（`pending`）。待機中・薄くした選択肢の地は面の `card`。
 */
function choiceStyles(
  colors: Palette,
): Readonly<Record<ChoiceFeedbackTone, ViewStyle>> {
  return {
    idle: { borderColor: colors.surface300, backgroundColor: colors.card },
    pending: {
      borderColor: colors.pendingBorder,
      backgroundColor: colors.pending,
    },
    correct: {
      borderColor: colors.success,
      backgroundColor: colors.successSubtle,
    },
    wrong: {
      borderColor: colors.destructive,
      backgroundColor: colors.destructiveSubtle,
    },
    dimmed: {
      borderColor: colors.surface300,
      backgroundColor: colors.card,
      opacity: 0.5,
    },
  };
}

const choiceStylesFor = perPalette(choiceStyles);

/**
 * 選択肢ボタンの正誤配色（web の `getFeedbackStyles`）
 * 選択肢配色
 *
 * 状態の判定（採点待ち → 正解 → 選んだ不正解 → それ以外）は
 * `choiceFeedbackTone`（web と共通）。
 *
 * @param colors 今の外観のパレット（`useColors()`）。省略するとライト
 */
export function choiceFeedbackStyle(
  showFeedback: boolean,
  isSelected: boolean,
  isCorrect: boolean,
  colors: Palette = PALETTES.light,
): ViewStyle {
  return choiceStylesFor(colors)[
    choiceFeedbackTone(showFeedback, isSelected, isCorrect)
  ];
}

/**
 * 選択肢ボタンに渡す配色と無効状態をまとめて組み立てる
 * 選択肢フィードバックprops
 *
 * カウントダウン中とフィードバック中は押させない。
 *
 * @param colors 今の外観のパレット（`useColors()`）。省略するとライト
 */
export function choiceFeedbackProps(
  params: {
    readonly showFeedback: boolean;
    readonly isCountingDown: boolean;
    readonly isSelected: boolean;
    readonly isCorrect: boolean;
  },
  colors: Palette = PALETTES.light,
): { readonly feedbackStyle: ViewStyle; readonly disabled: boolean } {
  const { showFeedback, isCountingDown, isSelected, isCorrect } = params;
  return {
    feedbackStyle: choiceFeedbackStyle(
      showFeedback,
      isSelected,
      isCorrect,
      colors,
    ),
    disabled: showFeedback || isCountingDown,
  };
}
