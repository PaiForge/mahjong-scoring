// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { IntlWrapper } from "../../test/intl-wrapper";
import { useTierRounding } from "./use-tier-rounding";

describe("useTierRounding", () => {
  it("翻数即答の辞書から丸めた結論の行を引く", () => {
    const { result } = renderHook(
      () =>
        useTierRounding(
          [
            { name: "清一色", han: 6 },
            { name: "立直", han: 1 },
          ],
          6,
        ),
      { wrapper: IntlWrapper },
    );
    expect(result.current).toEqual({ label: "6〜7翻は", value: "跳満" });
  });

  it("役満は「13翻以上は 役満」", () => {
    const { result } = renderHook(
      () =>
        useTierRounding(
          [
            { name: "四暗刻", han: 13 },
            { name: "ドラ", han: 3 },
          ],
          13,
        ),
      { wrapper: IntlWrapper },
    );
    expect(result.current).toEqual({ label: "13翻以上は", value: "役満" });
  });
});
