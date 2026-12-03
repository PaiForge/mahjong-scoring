import { describe, expect, it } from "vitest";

import { onboardingSlides, resolveOnboardingGate } from "./onboarding-gate";

describe("resolveOnboardingGate", () => {
  it("見ていないゲストには紹介を出す", () => {
    expect(resolveOnboardingGate("pending", "signedOut")).toBe("show");
  });

  it("ログインを出せないビルドでも、見ていなければ紹介を出す", () => {
    expect(resolveOnboardingGate("pending", "unavailable")).toBe("show");
  });

  it("見ていなくてもログイン中の人には出さない", () => {
    expect(resolveOnboardingGate("pending", "signedIn")).toBe("pass");
  });

  it("見ていない人は、ログインの状態を読み終えるまで待つ", () => {
    expect(resolveOnboardingGate("pending", "loading")).toBe("wait");
  });

  it("記録を読み終えるまで待つ", () => {
    expect(resolveOnboardingGate("loading", "signedOut")).toBe("wait");
    expect(resolveOnboardingGate("loading", "signedIn")).toBe("wait");
  });

  it("見終えた人はログインの状態を待たずに通す", () => {
    expect(resolveOnboardingGate("completed", "loading")).toBe("pass");
    expect(resolveOnboardingGate("completed", "signedOut")).toBe("pass");
  });
});

describe("onboardingSlides", () => {
  it("ゲストには登録のスライドで終わる 4 枚を出す", () => {
    expect(onboardingSlides("signedOut")).toEqual([
      "lessons",
      "practice",
      "dojo",
      "account",
    ]);
  });

  it("ログイン中の人には登録のスライドを出さない", () => {
    expect(onboardingSlides("signedIn")).toEqual([
      "lessons",
      "practice",
      "dojo",
    ]);
  });

  it("ログインを出せないビルドでは登録のスライドを出さない", () => {
    expect(onboardingSlides("unavailable")).not.toContain("account");
  });
});
