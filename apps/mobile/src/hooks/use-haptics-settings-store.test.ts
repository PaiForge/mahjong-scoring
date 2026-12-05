import { beforeEach, describe, expect, it, vi } from "vitest";

const storage = vi.hoisted(() => ({
  saved: new Map<string, string>(),
  failReads: false,
}));

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async (name: string) => {
      if (storage.failReads) throw new Error("read failed");
      return storage.saved.get(name) ?? null;
    },
    setItem: async (name: string, value: string) => {
      storage.saved.set(name, value);
    },
    removeItem: async (name: string) => {
      storage.saved.delete(name);
    },
  },
}));

const STORAGE_NAME = "mahjong-haptics-settings";

/** 保存先の読み書きは非同期なので、終わるまで待つ */
async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * アプリの起動を模して、ストアのモジュールを読み込み直す
 *
 * 保存値の読み込みは読み込んだ時点で始まるので、終わるまで待ってから返す。
 */
async function launch() {
  vi.resetModules();
  const { useHapticsSettingsStore } =
    await import("./use-haptics-settings-store");
  await settle();
  return useHapticsSettingsStore;
}

beforeEach(() => {
  storage.saved.clear();
  storage.failReads = false;
});

describe("振動の設定の読み込み", () => {
  it("保存値が無ければ振動を出す", async () => {
    const store = await launch();

    expect(store.getState().hapticsEnabled).toBe(true);
  });

  it("オフで保存されていれば、起動後は振動を出さない", async () => {
    storage.saved.set(
      STORAGE_NAME,
      JSON.stringify({ state: { hapticsEnabled: false }, version: 0 }),
    );

    const store = await launch();

    expect(store.getState().hapticsEnabled).toBe(false);
  });

  it("読み込みに失敗したら既定（出す）のまま進む", async () => {
    storage.saved.set(
      STORAGE_NAME,
      JSON.stringify({ state: { hapticsEnabled: false }, version: 0 }),
    );
    storage.failReads = true;

    const store = await launch();

    expect(store.getState().hapticsEnabled).toBe(true);
  });

  it("オフにした設定は次の起動に引き継がれる", async () => {
    const first = await launch();
    first.getState().setHapticsEnabled(false);
    await settle();

    const second = await launch();

    expect(second.getState().hapticsEnabled).toBe(false);
  });
});
