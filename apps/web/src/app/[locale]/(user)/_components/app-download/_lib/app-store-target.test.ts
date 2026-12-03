import { describe, expect, it } from "vitest";

import { iosAppStoreUrl } from "@/config";

import { detectMobilePlatform, resolveAppStoreUrl } from "./app-store-target";

const UA = {
  iphoneSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  iphoneChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
  iphoneLine:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.19.0",
  ipadDesktopMode:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
  ipadMobileMode:
    "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  androidChrome:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  desktopChrome:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
} as const;

describe("detectMobilePlatform", () => {
  it.each([UA.iphoneSafari, UA.iphoneChrome, UA.iphoneLine])(
    "iPhone のブラウザはどれも iOS とみなす: %s",
    (ua) => {
      expect(detectMobilePlatform(ua)).toBe("ios");
    },
  );

  it("Android の端末は android とみなす", () => {
    expect(detectMobilePlatform(UA.androidChrome)).toBe("android");
  });

  it.each([UA.ipadDesktopMode, UA.ipadMobileMode, UA.desktopChrome])(
    "iPad とデスクトップはスマホとみなさない: %s",
    (ua) => {
      expect(detectMobilePlatform(ua)).toBeUndefined();
    },
  );
});

describe("resolveAppStoreUrl", () => {
  it("iPhone には言語に合った App Store のページを返す", () => {
    expect(resolveAppStoreUrl(UA.iphoneChrome, "ja")).toBe(
      iosAppStoreUrl("ja"),
    );
    expect(resolveAppStoreUrl(UA.iphoneSafari, "en")).toBe(
      iosAppStoreUrl("en"),
    );
  });

  it("Android 版はまだストアに無いので案内しない", () => {
    expect(resolveAppStoreUrl(UA.androidChrome, "ja")).toBeUndefined();
  });

  it("スマホでない端末には案内しない", () => {
    expect(resolveAppStoreUrl(UA.desktopChrome, "ja")).toBeUndefined();
  });
});
