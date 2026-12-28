// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  applyThemePreference,
  parseThemePreference,
  readThemePreference,
  resolveTheme,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
  type ThemePreference,
} from "../theme-preference";

/** OS の配色を固定した matchMedia に差し替える */
function stubSystemDark(dark: boolean) {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: dark && query === "(prefers-color-scheme: dark)",
        media: query,
      }) as MediaQueryList,
  );
}

/** 描画前スクリプトを実行し、付いた属性を返す */
function runInitScript(): string | undefined {
  new Function(THEME_INIT_SCRIPT)();
  return document.documentElement.dataset.theme;
}

beforeEach(() => {
  window.localStorage.clear();
  delete document.documentElement.dataset.theme;
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("resolveTheme", () => {
  it("system は OS の設定に従う", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });

  it("light / dark は OS の設定より優先する", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });
});

describe("parseThemePreference", () => {
  it("知らない値と欠落は system に読み替える", () => {
    expect(parseThemePreference(null)).toBe("system");
    expect(parseThemePreference("blue")).toBe("system");
    expect(parseThemePreference("dark")).toBe("dark");
  });
});

describe("readThemePreference", () => {
  it("保存が無ければ system", () => {
    expect(readThemePreference()).toBe("system");
  });

  it("保存された値を返す", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");
    expect(readThemePreference()).toBe("light");
  });

  it("localStorage が読めなければ system", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    expect(readThemePreference()).toBe("system");
  });
});

describe("THEME_INIT_SCRIPT", () => {
  const cases: ReadonlyArray<
    readonly [ThemePreference | null, boolean, "light" | "dark"]
  > = [
    [null, false, "light"],
    [null, true, "dark"],
    ["system", true, "dark"],
    ["light", true, "light"],
    ["dark", false, "dark"],
  ];

  it.each(cases)(
    "保存 %s・OS ダーク %s のとき %s を付け、applyThemePreference と一致する",
    (stored, osDark, expected) => {
      stubSystemDark(osDark);
      if (stored) window.localStorage.setItem(THEME_STORAGE_KEY, stored);

      expect(runInitScript()).toBe(expected);

      delete document.documentElement.dataset.theme;
      applyThemePreference(readThemePreference());
      expect(document.documentElement.dataset.theme).toBe(expected);
    },
  );

  it("localStorage が読めなくても例外を投げず、属性を付けない（ライトで描く）", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    expect(runInitScript()).toBeUndefined();
  });
});
