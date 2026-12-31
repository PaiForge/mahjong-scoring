// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";

import { useAuth as mockUseAuth } from "@/test/auth-context-mock";

import { useTableMode, useTableModeStore } from "./use-table-mode";

vi.mock(
  "@/app/_contexts/auth-context",
  async () => await import("@/test/auth-context-mock"),
);

const SANMA = { tableFormat: "sanma", sanmaRule: "mahjongSoul" } as const;
const YONMA = { tableFormat: "yonma", sanmaRule: undefined };

const currentMode = () => renderHook(() => useTableMode()).result.current;

describe("useTableMode", () => {
  beforeEach(() => {
    useTableModeStore.setState(SANMA);
  });

  it("会員は保存した形式とルールになる", () => {
    mockUseAuth.mockReturnValue({ user: { id: "u1" }, isLoading: false });
    expect(currentMode()).toEqual(SANMA);
  });

  it("未ログインと分かったら、三麻を保存していても四麻になる", () => {
    mockUseAuth.mockReturnValue({ user: null, isLoading: false });
    expect(currentMode()).toEqual(YONMA);
  });

  it("ログインを確かめているあいだは保存値を信じる", () => {
    mockUseAuth.mockReturnValue({ user: null, isLoading: true });
    expect(currentMode()).toEqual(SANMA);
  });

  it("サーバーの HTML は、保存値によらず四麻で描く", () => {
    mockUseAuth.mockReturnValue({ user: { id: "u1" }, isLoading: false });
    function Probe() {
      return <span>{useTableMode().tableFormat}</span>;
    }
    expect(renderToString(<Probe />)).toBe("<span>yonma</span>");
  });
});
