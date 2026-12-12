// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useResultRowExpansion } from "./use-result-row-expansion";

describe("useResultRowExpansion", () => {
  it("どの行も閉じた状態から始まる", () => {
    const { result } = renderHook(() => useResultRowExpansion());

    expect(result.current.isExpanded("han")).toBe(false);
    expect(result.current.isExpanded("fu")).toBe(false);
    expect(result.current.isExpanded("score")).toBe(false);
  });

  it("押した行だけを開き、もう一度押すと畳む", () => {
    const { result } = renderHook(() => useResultRowExpansion());

    act(() => result.current.toggle("han"));
    expect(result.current.isExpanded("han")).toBe(true);
    expect(result.current.isExpanded("fu")).toBe(false);

    act(() => result.current.toggle("han"));
    expect(result.current.isExpanded("han")).toBe(false);
  });

  it("行は別々に開閉し、ほかの行を開いても閉じない", () => {
    const { result } = renderHook(() => useResultRowExpansion());

    act(() => result.current.toggle("han"));
    act(() => result.current.toggle("score"));
    act(() => result.current.toggle("fu"));
    act(() => result.current.toggle("score"));

    expect(result.current.isExpanded("han")).toBe(true);
    expect(result.current.isExpanded("fu")).toBe(true);
    expect(result.current.isExpanded("score")).toBe(false);
  });
});
