import { beforeEach, describe, expect, it, vi } from "vitest";

const platform = vi.hoisted(() => ({ OS: "ios" }));
const saved = vi.hoisted(() => new Map<string, string>());

vi.mock("react-native", () => ({ Platform: platform }));
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async (name: string) => saved.get(name) ?? null,
    setItem: async (name: string, value: string) => {
      saved.set(name, value);
    },
    removeItem: async (name: string) => {
      saved.delete(name);
    },
  },
}));
vi.mock("expo-haptics", () => ({
  NotificationFeedbackType: {
    Success: "success",
    Warning: "warning",
    Error: "error",
  },
  AndroidHaptics: { Confirm: "confirm", Reject: "reject" },
  notificationAsync: vi.fn(async () => undefined),
  impactAsync: vi.fn(async () => undefined),
  selectionAsync: vi.fn(async () => undefined),
  performAndroidHapticsAsync: vi.fn(async () => undefined),
}));

import * as Haptics from "expo-haptics";

import { useHapticsSettingsStore } from "../hooks/use-haptics-settings-store";
import { hapticJudgement } from "./haptics";

/** ライブラリの振動の入口すべて。どれか 1 つでも呼ばれたら「振動した」と数える */
const LIBRARY_ENTRIES = [
  Haptics.notificationAsync,
  Haptics.impactAsync,
  Haptics.selectionAsync,
  Haptics.performAndroidHapticsAsync,
].map((entry) => vi.mocked(entry));

/**
 * 振動しうる出来事の呼び出しすべて。出来事の関数を足したらここに足す
 * （スイッチがオフのときに鳴らないことを、足した出来事にも確かめるため）
 */
const HAPTIC_EVENTS: readonly (readonly [string, () => void])[] = [
  ["答え合わせ・正解", () => hapticJudgement("correct")],
  ["答え合わせ・不正解", () => hapticJudgement("incorrect")],
];

/** 振動の呼び出しは待たずに投げるので、マイクロタスクが流れるのを待つ */
async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function libraryCallCount(): number {
  return LIBRARY_ENTRIES.reduce(
    (count, entry) => count + entry.mock.calls.length,
    0,
  );
}

beforeEach(() => {
  platform.OS = "ios";
  useHapticsSettingsStore.setState({ hapticsEnabled: true });
  for (const entry of LIBRARY_ENTRIES) {
    entry.mockReset();
    entry.mockResolvedValue(undefined);
  }
});

describe("出来事と振動の対応", () => {
  it("iOS の不正解は通知の Error だけを鳴らす", async () => {
    hapticJudgement("incorrect");
    await settle();

    expect(Haptics.notificationAsync).toHaveBeenCalledExactlyOnceWith("error");
    expect(libraryCallCount()).toBe(1);
  });

  it("Android の不正解は Reject だけを鳴らし、波形の模擬になる入口を使わない", async () => {
    platform.OS = "android";

    hapticJudgement("incorrect");
    await settle();

    expect(Haptics.performAndroidHapticsAsync).toHaveBeenCalledExactlyOnceWith(
      "reject",
    );
    expect(libraryCallCount()).toBe(1);
  });

  it.each(["ios", "android"])("%s の正解では鳴らさない", async (os) => {
    platform.OS = os;

    hapticJudgement("correct");
    await settle();

    expect(libraryCallCount()).toBe(0);
  });
});

describe("振動をオフにする設定", () => {
  it.each(HAPTIC_EVENTS)(
    "オフのとき「%s」はどちらの OS でも鳴らさない",
    async (_name, fire) => {
      useHapticsSettingsStore.getState().setHapticsEnabled(false);

      for (const os of ["ios", "android"]) {
        platform.OS = os;
        fire();
      }
      await settle();

      expect(libraryCallCount()).toBe(0);
    },
  );

  it("オンに戻すとまた鳴る", async () => {
    useHapticsSettingsStore.getState().setHapticsEnabled(false);
    useHapticsSettingsStore.getState().setHapticsEnabled(true);

    hapticJudgement("incorrect");
    await settle();

    expect(libraryCallCount()).toBe(1);
  });
});

describe("振動できない環境", () => {
  it("ライブラリが失敗を返しても、呼び出し側には何も伝えない", async () => {
    vi.mocked(Haptics.notificationAsync).mockRejectedValue(
      new Error("unavailable"),
    );

    expect(() => hapticJudgement("incorrect")).not.toThrow();
    await settle();
  });

  it("ライブラリがその場で投げても（古い Android の Reject 等）、呼び出し側には何も伝えない", async () => {
    platform.OS = "android";
    vi.mocked(Haptics.performAndroidHapticsAsync).mockImplementation(() => {
      throw new Error("not supported");
    });

    expect(() => hapticJudgement("incorrect")).not.toThrow();
    await settle();
  });
});
