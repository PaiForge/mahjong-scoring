// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { takeToastOnArrival, toastOnArrival } from "./toast-on-arrival";

describe("toastOnArrival", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it("預けた文言を着地先の pathname で取り出せる", () => {
    toastOnArrival("/practice/jantou-fu", "練習を終了しました");
    expect(takeToastOnArrival("/practice/jantou-fu")).toEqual({
      message: "練習を終了しました",
      tone: "notice",
    });
  });

  it("一度取り出したら空になる（同じページへ戻るたびに再表示しない）", () => {
    toastOnArrival("/practice", "練習を終了しました");
    takeToastOnArrival("/practice");
    expect(takeToastOnArrival("/practice")).toBeNull();
  });

  it("着地先が違えば出さず、預かりも捨てる（後から無関係なページで出さない）", () => {
    toastOnArrival("/practice", "練習を終了しました");
    expect(takeToastOnArrival("/mypage")).toBeNull();
    expect(takeToastOnArrival("/practice")).toBeNull();
  });

  it("href のクエリ・ハッシュは着地判定に使わない", () => {
    toastOnArrival(
      "/practice/agari-score?bakaze=ton#board",
      "練習を終了しました",
    );
    expect(takeToastOnArrival("/practice/agari-score")?.message).toBe(
      "練習を終了しました",
    );
  });

  it("出し方を渡せば預かりが覚える（濃い塗りの完了を淡い報告に変えない）", () => {
    toastOnArrival("/", "退会が完了しました", "success");
    expect(takeToastOnArrival("/")?.tone).toBe("success");
  });

  it("何も預けていなければ null を返す", () => {
    expect(takeToastOnArrival("/practice")).toBeNull();
  });

  it("ページを読み込み直しても（モジュールが作り直されても）着地先で取り出せる", async () => {
    toastOnArrival("/mypage?tab=1", "ログインしました", "success");
    vi.resetModules();
    const reloaded = await import("./toast-on-arrival");
    expect(reloaded.takeToastOnArrival("/mypage")).toEqual({
      message: "ログインしました",
      tone: "success",
    });
    expect(reloaded.takeToastOnArrival("/mypage")).toBeNull();
  });

  it("読み込み直した先が違えば、写しも捨てる", async () => {
    toastOnArrival("/mypage", "ログインしました", "success");
    vi.resetModules();
    const reloaded = await import("./toast-on-arrival");
    expect(reloaded.takeToastOnArrival("/mypage/setup-username")).toBeNull();
    expect(reloaded.takeToastOnArrival("/mypage")).toBeNull();
  });

  it("英語のページでは着地先の /en 接頭辞を外して比べる（預ける href はロケール非依存）", () => {
    toastOnArrival("/practice/jantou-fu", "Practice ended");
    expect(takeToastOnArrival("/en/practice/jantou-fu")?.message).toBe(
      "Practice ended",
    );
  });

  it("接頭辞付きの href を預けても、接頭辞なしの着地先と同じパスとして比べる", () => {
    toastOnArrival("/en/practice?variant=all", "Practice ended");
    expect(takeToastOnArrival("/practice")?.message).toBe("Practice ended");
  });

  it("英語の別のページに着いたら出さない（接頭辞を外しても別のパス）", () => {
    toastOnArrival("/practice/jantou-fu", "Practice ended");
    expect(takeToastOnArrival("/en/practice")).toBeNull();
  });

  it("壊れた写しは無視する", () => {
    sessionStorage.setItem("toast-on-arrival", "{");
    expect(takeToastOnArrival("/")).toBeNull();
  });
});
