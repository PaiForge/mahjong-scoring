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

const STORAGE_NAME = "mahjong-appearance-settings";

/** 保存先の読み書きは非同期なので、終わるまで待つ */
async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

/** アプリの起動を模して、ストアのモジュールを読み込み直す */
async function launch() {
  vi.resetModules();
  const { useAppearanceSettingsStore } =
    await import("./use-appearance-settings-store");
  await settle();
  return useAppearanceSettingsStore;
}

function save(appearance: unknown): void {
  storage.saved.set(
    STORAGE_NAME,
    JSON.stringify({ state: { appearance }, version: 0 }),
  );
}

beforeEach(() => {
  storage.saved.clear();
  storage.failReads = false;
});

describe("外観の設定の読み込み", () => {
  it("保存値が無ければ OS に従う", async () => {
    const store = await launch();

    expect(store.getState().appearance).toBe("system");
  });

  it("ダークで保存されていれば、起動後はダーク", async () => {
    save("dark");

    const store = await launch();

    expect(store.getState().appearance).toBe("dark");
  });

  it("知らない値で保存されていたら OS に従う", async () => {
    save("sepia");

    const store = await launch();

    expect(store.getState().appearance).toBe("system");
  });

  it("読み込みに失敗したら既定（OS に従う）のまま進む", async () => {
    save("dark");
    storage.failReads = true;

    const store = await launch();

    expect(store.getState().appearance).toBe("system");
  });

  it("選んだ外観は次の起動に引き継がれる", async () => {
    const first = await launch();
    first.getState().setAppearance("light");
    await settle();

    const second = await launch();

    expect(second.getState().appearance).toBe("light");
  });
});
