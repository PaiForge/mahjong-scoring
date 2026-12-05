import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import { iosAppStoreUrl } from "@/config";
import { messages } from "@mahjong-scoring/messages/ja";

import { AppInstallBanner } from "./app-install-banner";
import {
  BANNER_DISMISSED_AT_KEY,
  BANNER_SNOOZE_MS,
} from "./_lib/banner-dismissal";

vi.mock("next/navigation", async () => await import("@/test/navigation-mock"));

import { setPathname } from "@/test/navigation-mock";

const IPHONE_CHROME =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1";
const DESKTOP =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function renderAt(pathname: string, userAgent: string) {
  setPathname(pathname);
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(userAgent);
  render(
    <NextIntlClientProvider
      locale="ja"
      messages={{ appDownload: messages.appDownload }}
    >
      <AppInstallBanner />
    </NextIntlClientProvider>,
  );
}

function queryBanner() {
  return screen.queryByRole("complementary", { name: "アプリの案内" });
}

describe("AppInstallBanner", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("iPhone では Safari 以外のブラウザでも App Store への帯を出す", () => {
    renderAt("/practice", IPHONE_CHROME);

    expect(queryBanner()).not.toBeNull();
    expect(
      screen.getByRole("link", { name: "入手" }).getAttribute("href"),
    ).toBe(iosAppStoreUrl("ja"));
  });

  it("スマホでない端末には出さない", () => {
    renderAt("/practice", DESKTOP);

    expect(queryBanner()).toBeNull();
  });

  it("解答中の画面には出さない", () => {
    renderAt("/practice/jantou-fu/play", IPHONE_CHROME);

    expect(queryBanner()).toBeNull();
  });

  it("閉じると消え、閉じた日時を端末に残す", () => {
    renderAt("/practice", IPHONE_CHROME);

    fireEvent.click(screen.getByRole("button", { name: "閉じる" }));

    expect(queryBanner()).toBeNull();
    expect(localStorage.getItem(BANNER_DISMISSED_AT_KEY)).not.toBeNull();
  });

  it("閉じてから期間内に開き直しても出さない", () => {
    localStorage.setItem(
      BANNER_DISMISSED_AT_KEY,
      String(Date.now() - BANNER_SNOOZE_MS / 2),
    );

    renderAt("/practice", IPHONE_CHROME);

    expect(queryBanner()).toBeNull();
  });
});
