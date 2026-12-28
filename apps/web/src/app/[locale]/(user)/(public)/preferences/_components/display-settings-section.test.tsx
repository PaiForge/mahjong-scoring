/**
 * DisplaySettingsSection（設定ページの「表示」の節）の外観の行
 *
 * @description
 * - 3 択（システムに合わせる / ライト / ダーク）をこの順で出し、既定は「システムに合わせる」
 * - 選ぶとその場で `<html data-theme>` が付け替わり、localStorage に保存される
 * - 保存した値は描き直し（再読み込み）後も選択中として出る
 * - 行の id は `PREFERENCE_ANCHORS.appearance`（ページ外からのリンクの着地先）
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PREFERENCE_ANCHORS } from "@mahjong-scoring/features/settings/preference-anchors";

import { THEME_STORAGE_KEY } from "@/app/_lib/theme-preference";

vi.mock("next-intl", async () => await import("@/test/intl-mock"));

const { DisplaySettingsSection } = await import("./display-settings-section");

const OPTION_KEYS = [
  "appearanceOptions.system",
  "appearanceOptions.light",
  "appearanceOptions.dark",
] as const;

function optionButton(key: (typeof OPTION_KEYS)[number]): HTMLElement {
  return screen.getByRole("button", { name: key });
}

beforeEach(() => {
  window.localStorage.clear();
  delete document.documentElement.dataset.theme;
});

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe("DisplaySettingsSection の外観", () => {
  it("3 択をシステム・ライト・ダークの順で出し、保存が無ければシステムに合わせる", () => {
    render(<DisplaySettingsSection />);
    const group = screen.getByRole("group", { name: "appearanceTitle" });
    const labels = Array.from(group.querySelectorAll("button")).map(
      (b) => b.textContent,
    );
    expect(labels).toEqual([...OPTION_KEYS]);
    expect(
      optionButton("appearanceOptions.system").getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("ダークを選ぶとその場で data-theme が dark になり、端末に保存する", () => {
    render(<DisplaySettingsSection />);
    fireEvent.click(optionButton("appearanceOptions.dark"));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(
      optionButton("appearanceOptions.dark").getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("ライトを選ぶと data-theme が light になる", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    render(<DisplaySettingsSection />);
    fireEvent.click(optionButton("appearanceOptions.light"));
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("端末に保存できなくても、このページの表示は切り替える", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    render(<DisplaySettingsSection />);
    fireEvent.click(optionButton("appearanceOptions.dark"));
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("保存した値は描き直し（再読み込み）後も選択中として出る", () => {
    const first = render(<DisplaySettingsSection />);
    fireEvent.click(optionButton("appearanceOptions.dark"));
    first.unmount();

    render(<DisplaySettingsSection />);
    expect(
      optionButton("appearanceOptions.dark").getAttribute("aria-pressed"),
    ).toBe("true");
    expect(
      optionButton("appearanceOptions.system").getAttribute("aria-pressed"),
    ).toBe("false");
  });

  it("行の id はページ外からのリンクの着地先（appearance）", () => {
    const { container } = render(<DisplaySettingsSection />);
    const row = container.querySelector(`#${PREFERENCE_ANCHORS.appearance}`);
    expect(row).not.toBeNull();
    expect(row?.textContent).toContain("appearanceTitle");
  });
});
