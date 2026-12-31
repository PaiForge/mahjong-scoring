// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { createDisplaySettingsStore } from "./use-display-settings-store";
import { createPracticeVariantStore } from "./use-practice-variant-store";
import { createRuleSettingsStore } from "./use-rule-settings-store";
import { createScoreSettingsStore } from "./use-score-settings-store";
import { createTableModeStore } from "./use-table-mode-store";
import { createTrainingSettingsStore } from "./use-training-settings-store";
import {
  createAsyncStorage,
  createMemoryStorage,
} from "../test/memory-storage";

describe("設定ストアの保存先の注入", () => {
  it("渡した保存先に既存の保存名で書き込む", () => {
    // 保存名を変えると既存ユーザーの設定が読めなくなるため固定する
    const { data, storage } = createMemoryStorage();
    const { useRuleSettingsStore } = createRuleSettingsStore({
      storage: () => storage,
    });

    act(() => useRuleSettingsStore.getState().setKiriageMangan(true));

    const saved = JSON.parse(data.get("mahjong-rule-settings") ?? "{}");
    expect(saved.state.kiriageMangan).toBe(true);
  });

  it("同期の保存先なら生成した時点で保存値が載っている", () => {
    // 出題側は getState() でルールを読むため、描画を待たずに値が要る
    const { storage } = createMemoryStorage({
      "mahjong-rule-settings": JSON.stringify({
        state: { kiriageMangan: true },
        version: 0,
      }),
    });
    const { useRuleSettingsStore } = createRuleSettingsStore({
      storage: () => storage,
    });

    expect(useRuleSettingsStore.getState().kiriageMangan).toBe(true);
  });

  it("非同期の保存先でも読み込み後に保存値が反映される", async () => {
    const { storage } = createAsyncStorage({
      "mahjong-training-settings": JSON.stringify({
        state: { autoAdvanceOnCorrect: true },
        version: 0,
      }),
    });
    const { useAutoAdvanceOnCorrect } = createTrainingSettingsStore({
      storage: () => storage,
    });

    const { result } = renderHook(() => useAutoAdvanceOnCorrect());
    await waitFor(() => expect(result.current).toBe(true));
  });

  it("ハイドレーションガードが既定値を返す間は保存値を出さない", () => {
    const { storage } = createMemoryStorage({
      "mahjong-training-settings": JSON.stringify({
        state: { autoAdvanceOnCorrect: true },
        version: 0,
      }),
    });
    const { useAutoAdvanceOnCorrect } = createTrainingSettingsStore({
      storage: () => storage,
      // サーバー描画とハイドレーション前（web）を模す
      useHydrated: (_value, fallback) => fallback,
    });

    const { result } = renderHook(() => useAutoAdvanceOnCorrect());
    expect(result.current).toBe(false);
  });
});

describe("表示設定の子ツモの入力方式", () => {
  it("項目が無い既存の保存値からは既定の組の select で復元する", () => {
    // 項目を足す前に保存された値。浅いマージで欠けた項目が既定値で補われる
    const { storage } = createMemoryStorage({
      "mahjong-display-settings": JSON.stringify({
        state: {
          doraDisplay: "actual",
          termLinks: true,
          fuHanOrder: "fu-first",
        },
        version: 0,
      }),
    });
    const { useDisplaySettingsStore } = createDisplaySettingsStore({
      storage: () => storage,
    });

    expect(useDisplaySettingsStore.getState().koTsumoInput).toBe("combined");
    expect(useDisplaySettingsStore.getState().doraDisplay).toBe("actual");
  });

  it("分割入力を保存すると次に作ったストアで復元される", () => {
    const { data, storage } = createMemoryStorage();
    const first = createDisplaySettingsStore({ storage: () => storage });
    act(() =>
      first.useDisplaySettingsStore.getState().setKoTsumoInput("split"),
    );

    const { storage: reloaded } = createMemoryStorage(Object.fromEntries(data));
    const second = createDisplaySettingsStore({ storage: () => reloaded });
    const { result } = renderHook(() => second.useKoTsumoInput());
    expect(result.current).toBe("split");
  });
});

describe("点数練習の設定ストア", () => {
  it("項目を足す前の保存値は既定値で補い、版の移行を挟まない", () => {
    // 保存値の版は持たない方針。足した項目（requireHanFu）は浅いマージで
    // 既定値になり、保存済みの項目はそのまま残る
    const { data, storage } = createMemoryStorage({
      "score-settings": JSON.stringify({
        state: { requireYaku: true },
        version: 0,
      }),
    });
    const useStore = createScoreSettingsStore("score-settings", {
      storage: () => storage,
    });

    expect(useStore.getState().requireYaku).toBe(true);
    expect(useStore.getState().requireHanFu).toBe(false);

    act(() => useStore.getState().setExactHan(true));
    const saved = JSON.parse(data.get("score-settings") ?? "{}");
    expect(saved.state.requireYaku).toBe(true);
    expect(saved.version).toBe(0);
  });
});

describe("対局の形式のモード", () => {
  it("保存値が無ければ四麻で始まり、選んだ形式とルールを保存する", () => {
    // 保存名を変えると、切り替えた人が四麻に戻る
    const { data, storage } = createMemoryStorage();
    const useStore = createTableModeStore({ storage: () => storage });

    expect(useStore.getState().tableFormat).toBe("yonma");
    expect(useStore.getState().sanmaRule).toBe("tenhou");

    act(() => {
      useStore.getState().setTableFormat("sanma");
      useStore.getState().setSanmaRule("mahjongSoul");
    });
    const saved = JSON.parse(data.get("mahjong-table-mode") ?? "{}");
    expect(saved.state).toEqual({
      tableFormat: "sanma",
      sanmaRule: "mahjongSoul",
    });
  });

  it("四麻に戻しても、選んだ三麻のルールを忘れない", () => {
    const { storage } = createMemoryStorage();
    const useStore = createTableModeStore({ storage: () => storage });

    act(() => {
      useStore.getState().setTableFormat("sanma");
      useStore.getState().setSanmaRule("mahjongSoul");
      useStore.getState().setTableFormat("yonma");
    });
    expect(useStore.getState().sanmaRule).toBe("mahjongSoul");
  });
});

describe("前回の出題設定", () => {
  it("練習ごとに保存名へ書き込み、他の練習の値を消さない", () => {
    const { data, storage } = createMemoryStorage();
    const { usePracticeVariantStore } = createPracticeVariantStore({
      storage: () => storage,
    });

    act(() => {
      usePracticeVariantStore
        .getState()
        .rememberVariant("total-fu", "up_to_60");
      usePracticeVariantStore.getState().rememberVariant("yaku-han", "all");
    });

    const saved = JSON.parse(data.get("mahjong-practice-variants") ?? "{}");
    expect(saved.state.lastVariants).toEqual({
      "total-fu": "up_to_60",
      "yaku-han": "all",
    });
  });

  it("同期の保存先なら最初の描画から読み終えている", () => {
    const { storage } = createMemoryStorage({
      "mahjong-practice-variants": JSON.stringify({
        state: { lastVariants: { "total-fu": "up_to_60" } },
        version: 0,
      }),
    });
    const { useRememberedPracticeVariant } = createPracticeVariantStore({
      storage: () => storage,
    });

    const { result } = renderHook(() =>
      useRememberedPracticeVariant("total-fu"),
    );
    expect(result.current).toEqual({ ready: true, variant: "up_to_60" });
  });

  it("非同期の保存先では読み終えるまで ready にならない", async () => {
    const { storage } = createAsyncStorage({
      "mahjong-practice-variants": JSON.stringify({
        state: { lastVariants: { "total-fu": "all" } },
        version: 0,
      }),
    });
    const { useRememberedPracticeVariant } = createPracticeVariantStore({
      storage: () => storage,
    });

    const { result } = renderHook(() =>
      useRememberedPracticeVariant("total-fu"),
    );
    expect(result.current.ready).toBe(false);
    await waitFor(() =>
      expect(result.current).toEqual({ ready: true, variant: "all" }),
    );
  });
});
