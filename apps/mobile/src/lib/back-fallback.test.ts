import { describe, expect, it } from "vitest";

import { backFallbackHref } from "./back-fallback";

describe("backFallbackHref", () => {
  it("レッスンはレッスンの目次へ", () => {
    expect(backFallbackHref("/lessons/why-scoring-is-complex")).toBe(
      "/lessons",
    );
  });

  it("道場の下と昇級試験は道場へ", () => {
    expect(backFallbackHref("/dojo/ranks/kyu-5")).toBe("/dojo");
    expect(backFallbackHref("/exam/mangan")).toBe("/dojo");
  });

  it("参照の下は入口のある点数表のタブへ", () => {
    expect(backFallbackHref("/reference/yaku")).toBe("/score-table");
    expect(backFallbackHref("/reference/glossary/fu")).toBe("/score-table");
  });

  it("設定の下は設定へ、設定は入口のマイページへ", () => {
    expect(backFallbackHref("/preferences/yaku-order")).toBe("/preferences");
    expect(backFallbackHref("/preferences")).toBe("/mypage");
  });

  it("アカウント・ユーザー名の設定は入口のマイページへ、退会はアカウントへ", () => {
    expect(backFallbackHref("/mypage/setup-username")).toBe("/mypage");
    expect(backFallbackHref("/mypage/account")).toBe("/mypage");
    expect(backFallbackHref("/mypage/account/delete")).toBe("/mypage/account");
  });

  it("ログイン・登録はホームへ", () => {
    expect(backFallbackHref("/sign-in")).toBe("/");
    expect(backFallbackHref("/sign-up")).toBe("/");
  });

  it("本日の問題は入口のホームへ", () => {
    expect(backFallbackHref("/daily-problem")).toBe("/");
    expect(backFallbackHref("/daily-problem/sanma")).toBe("/");
  });

  it("マイページの下はマイページへ、マイページは入口のホームへ", () => {
    expect(backFallbackHref("/mypage/challenges")).toBe("/mypage");
    expect(backFallbackHref("/mypage")).toBe("/");
  });

  it("練習とそれ以外は練習一覧へ", () => {
    expect(backFallbackHref("/practice/jantou-fu")).toBe("/practice");
    expect(backFallbackHref("/unknown")).toBe("/practice");
  });
});
