import { describe, expect, it } from "vitest";

import { type ColorScheme, PALETTES } from "../lib/theme";
import {
  choiceFeedbackProps,
  choiceFeedbackStyle,
  feedbackFrameStyle,
} from "./feedback-styles";

const SCHEMES: readonly ColorScheme[] = ["light", "dark"];

describe.each(SCHEMES)("choiceFeedbackStyle（%s）", (scheme) => {
  const colors = PALETTES[scheme];

  it("採点待ち（押した直後・正誤の前）は灰で、正解の塗りと別の色", () => {
    const style = choiceFeedbackStyle(false, true, false, colors);
    expect(style).toEqual({
      borderColor: colors.pendingBorder,
      backgroundColor: colors.pending,
    });
    // 正解の塗りと同じ値だと「緑になってから赤に変わる」ように見える
    expect(style.backgroundColor).not.toBe(colors.successSubtle);
  });

  it("採点待ちは正誤（isCorrect）によらず同じ灰", () => {
    expect(choiceFeedbackStyle(false, true, true, colors)).toEqual(
      choiceFeedbackStyle(false, true, false, colors),
    );
  });

  it("押していない選択肢は面（card）の地", () => {
    expect(choiceFeedbackStyle(false, false, false, colors)).toEqual({
      borderColor: colors.surface300,
      backgroundColor: colors.card,
    });
  });

  it("正解は success の枠と淡い塗り", () => {
    expect(choiceFeedbackStyle(true, true, true, colors)).toEqual({
      borderColor: colors.success,
      backgroundColor: colors.successSubtle,
    });
  });

  it("選ばなかった正解も正解の色で示す", () => {
    expect(choiceFeedbackStyle(true, false, true, colors)).toEqual({
      borderColor: colors.success,
      backgroundColor: colors.successSubtle,
    });
  });

  it("選んだ不正解は destructive の枠と淡い塗り", () => {
    expect(choiceFeedbackStyle(true, true, false, colors)).toEqual({
      borderColor: colors.destructive,
      backgroundColor: colors.destructiveSubtle,
    });
  });

  it("選ばなかった不正解は薄くする", () => {
    expect(choiceFeedbackStyle(true, false, false, colors)).toEqual({
      borderColor: colors.surface300,
      backgroundColor: colors.card,
      opacity: 0.5,
    });
  });

  it("choiceFeedbackProps は同じ外観の配色を渡す", () => {
    expect(
      choiceFeedbackProps(
        {
          showFeedback: true,
          isCountingDown: false,
          isSelected: true,
          isCorrect: true,
        },
        colors,
      ),
    ).toEqual({
      feedbackStyle: {
        borderColor: colors.success,
        backgroundColor: colors.successSubtle,
      },
      disabled: true,
    });
  });
});

describe.each(SCHEMES)("feedbackFrameStyle（%s）", (scheme) => {
  const colors = PALETTES[scheme];

  it("正誤の前は淡い枠の面（card）", () => {
    const plain = { borderColor: colors.panel, backgroundColor: colors.card };
    expect(feedbackFrameStyle(false, true, colors)).toEqual(plain);
    expect(feedbackFrameStyle(true, undefined, colors)).toEqual(plain);
  });

  it("正解は success、不正解は destructive", () => {
    expect(feedbackFrameStyle(true, true, colors)).toEqual({
      borderColor: colors.success,
      backgroundColor: colors.successSubtle,
    });
    expect(feedbackFrameStyle(true, false, colors)).toEqual({
      borderColor: colors.destructive,
      backgroundColor: colors.destructiveSubtle,
    });
  });
});

describe("外観", () => {
  it("ライトの待機中の地は白（面の card）", () => {
    expect(choiceFeedbackStyle(false, false, false, PALETTES.light)).toEqual({
      borderColor: PALETTES.light.surface300,
      backgroundColor: "#ffffff",
    });
    expect(feedbackFrameStyle(false, true, PALETTES.light)).toEqual({
      borderColor: PALETTES.light.panel,
      backgroundColor: "#ffffff",
    });
  });

  it("ダークの待機中の地はライトと別の色（白のままにしない）", () => {
    expect(
      choiceFeedbackStyle(false, false, false, PALETTES.dark).backgroundColor,
    ).not.toBe(
      choiceFeedbackStyle(false, false, false, PALETTES.light).backgroundColor,
    );
  });
});
