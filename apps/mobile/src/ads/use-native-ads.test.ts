import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  MOBILE_AD_SLOTS,
  type NativeAdView,
} from "@mahjong-scoring/features/ads/native-ad";
import { readPublicMobileApi } from "../auth/read-public-mobile-api";
import { useAppLocale } from "../lib/use-app-locale";
import {
  NATIVE_AD_PLACEHOLDER,
  clearNativeAdsCacheForTest,
  isNativeAdPlaceholder,
  resolveNativeAdsState,
  useNativeAds,
} from "./use-native-ads";

vi.mock("../auth/read-public-mobile-api", () => ({
  readPublicMobileApi: vi.fn(),
}));
vi.mock("../lib/use-app-locale", () => ({ useAppLocale: vi.fn() }));
// フックの外から state を差し込む。既定はまだ一度も読み終えていない状態
const hookState = vi.hoisted(() => ({ read: undefined as unknown }));
vi.mock("react", () => ({
  useState: () => [hookState.read, vi.fn()],
  useEffect: (effect: () => unknown) => effect(),
}));

const SLOT = MOBILE_AD_SLOTS.practiceGrid;
const OTHER_SLOT = MOBILE_AD_SLOTS.examResult;

function ad(id: string): NativeAdView {
  return {
    id,
    kind: "native_card",
    href: "https://example.com",
    icon: "📘",
    imageUrl: undefined,
    imageAlt: "",
    hand: undefined,
    title: `広告 ${id}`,
    description: undefined,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  clearNativeAdsCacheForTest();
  hookState.read = undefined;
  vi.mocked(readPublicMobileApi).mockResolvedValue(undefined);
});

describe("広告の言語", () => {
  it("英語では取得せず、読み込み中の印も読んだ広告も返さない", () => {
    vi.mocked(useAppLocale).mockReturnValue("en");
    hookState.read = { slot: SLOT, ads: [ad("a")] };
    expect(useNativeAds(SLOT)).toEqual([]);
    expect(readPublicMobileApi).not.toHaveBeenCalled();
  });
  it("日本語では取得し、読み終えた広告を返す", () => {
    vi.mocked(useAppLocale).mockReturnValue("ja");
    hookState.read = { slot: SLOT, ads: [ad("a")] };
    expect(useNativeAds(SLOT)).toEqual([ad("a")]);
    expect(readPublicMobileApi).toHaveBeenCalledOnce();
  });
});

describe("読み込み中", () => {
  it("日本語で読み終えるまでは 1 枠ぶんの印だけを返す", () => {
    vi.mocked(useAppLocale).mockReturnValue("ja");
    const ads = useNativeAds(SLOT);
    expect(ads).toHaveLength(1);
    expect(isNativeAdPlaceholder(ads[0]!)).toBe(true);
  });
  it("中身が同じでも、印そのもの以外は広告として扱う", () => {
    expect(isNativeAdPlaceholder({ ...NATIVE_AD_PLACEHOLDER })).toBe(false);
  });
  it("空の応答は読み込み中ではなく広告なし", () => {
    vi.mocked(useAppLocale).mockReturnValue("ja");
    hookState.read = { slot: SLOT, ads: [] };
    expect(useNativeAds(SLOT)).toEqual([]);
  });
});

describe("起動中のキャッシュ", () => {
  it("一度読めたスロットは、次に開いたとき読み終える前から広告を返す", async () => {
    vi.mocked(useAppLocale).mockReturnValue("ja");
    vi.mocked(readPublicMobileApi).mockResolvedValue({ ads: [ad("a")] });
    useNativeAds(SLOT);
    await vi.waitFor(() => expect(readPublicMobileApi).toHaveBeenCalled());
    await Promise.resolve();

    expect(useNativeAds(SLOT)).toEqual([ad("a")]);
    // 開くたびに読み直す
    expect(readPublicMobileApi).toHaveBeenCalledTimes(2);
  });
  it("失敗した応答は覚えず、次に開いたときも読み込み中から始める", async () => {
    vi.mocked(useAppLocale).mockReturnValue("ja");
    useNativeAds(SLOT);
    await Promise.resolve();
    await Promise.resolve();

    expect(isNativeAdPlaceholder(useNativeAds(SLOT)[0]!)).toBe(true);
  });
});

describe("resolveNativeAdsState", () => {
  it("この呼び出しで読んだ結果をキャッシュより優先する", () => {
    expect(
      resolveNativeAdsState({
        enabled: true,
        slot: SLOT,
        read: { slot: SLOT, ads: [ad("new")] },
        cached: [ad("old")],
      }),
    ).toEqual({ kind: "loaded", ads: [ad("new")] });
  });
  it("別のスロットの読んだ結果は使わない", () => {
    expect(
      resolveNativeAdsState({
        enabled: true,
        slot: SLOT,
        read: { slot: OTHER_SLOT, ads: [ad("other")] },
        cached: undefined,
      }),
    ).toEqual({ kind: "loading" });
  });
  it("読んでいなければキャッシュを返す", () => {
    expect(
      resolveNativeAdsState({
        enabled: true,
        slot: SLOT,
        read: undefined,
        cached: [ad("old")],
      }),
    ).toEqual({ kind: "loaded", ads: [ad("old")] });
  });
  it("広告を配らない言語では、キャッシュがあっても空", () => {
    expect(
      resolveNativeAdsState({
        enabled: false,
        slot: SLOT,
        read: undefined,
        cached: [ad("old")],
      }),
    ).toEqual({ kind: "loaded", ads: [] });
  });
});
