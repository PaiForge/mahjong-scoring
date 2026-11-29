// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useBreakdownPanelState } from "./use-breakdown-panel-state";

describe("useBreakdownPanelState", () => {
  it("閉じて、まだ何も選んでいない状態から始まる", () => {
    const { result } = renderHook(() => useBreakdownPanelState());

    expect(result.current.isOpen).toBe(false);
    expect(result.current.chosenKind).toBeUndefined();
  });

  it("入口の行で開閉し、選んだ内訳は閉じても保つ", () => {
    const { result } = renderHook(() => useBreakdownPanelState());

    act(() => result.current.toggle());
    act(() => result.current.choose("fu"));
    act(() => result.current.toggle());

    expect(result.current.isOpen).toBe(false);
    expect(result.current.chosenKind).toBe("fu");
  });

  it("閉じているときに値を押すと、その内訳で開く", () => {
    const { result } = renderHook(() => useBreakdownPanelState());

    act(() => result.current.reveal("fu", "han"));

    expect(result.current.isOpen).toBe(true);
    expect(result.current.chosenKind).toBe("fu");
  });

  it("別の内訳を出しているときに値を押すと、開いたままその内訳へ切り替える", () => {
    const { result } = renderHook(() => useBreakdownPanelState());
    act(() => result.current.toggle());

    act(() => result.current.reveal("fu", "han"));

    expect(result.current.isOpen).toBe(true);
    expect(result.current.chosenKind).toBe("fu");
  });

  it("出している内訳の値をもう一度押すと畳む", () => {
    const { result } = renderHook(() => useBreakdownPanelState());
    act(() => result.current.reveal("han", undefined));

    act(() => result.current.reveal("han", "han"));

    expect(result.current.isOpen).toBe(false);
  });
});
