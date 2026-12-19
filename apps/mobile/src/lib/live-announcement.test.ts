import { describe, expect, it } from "vitest";

import { nextAnnouncement } from "./live-announcement";

describe("nextAnnouncement", () => {
  it("初回は announceOnMount が true なら読む", () => {
    expect(
      nextAnnouncement({
        previous: undefined,
        current: { message: "正解", signal: undefined },
        announceOnMount: true,
      }),
    ).toBe("正解");
  });

  it("初回は announceOnMount が false なら読まない（常に出ている表示を開いただけで読ませない）", () => {
    expect(
      nextAnnouncement({
        previous: undefined,
        current: { message: "直近 30 日", signal: undefined },
        announceOnMount: false,
      }),
    ).toBeUndefined();
  });

  it("文も signal も変わらなければ読み直さない", () => {
    expect(
      nextAnnouncement({
        previous: { message: "正解", signal: 1 },
        current: { message: "正解", signal: 1 },
        announceOnMount: true,
      }),
    ).toBeUndefined();
  });

  it("文が変われば読む", () => {
    expect(
      nextAnnouncement({
        previous: { message: "直近 30 日", signal: undefined },
        current: { message: "12月1日", signal: undefined },
        announceOnMount: false,
      }),
    ).toBe("12月1日");
  });

  it("signal が変われば同じ文でも読む", () => {
    expect(
      nextAnnouncement({
        previous: { message: "正解", signal: 1 },
        current: { message: "正解", signal: 2 },
        announceOnMount: true,
      }),
    ).toBe("正解");
  });

  it("undefined から文字列になったら announceOnMount が false でも読む", () => {
    expect(
      nextAnnouncement({
        previous: { message: undefined, signal: undefined },
        current: { message: "保存しました", signal: undefined },
        announceOnMount: false,
      }),
    ).toBe("保存しました");
  });

  it("文が undefined なら読まない", () => {
    expect(
      nextAnnouncement({
        previous: undefined,
        current: { message: undefined, signal: undefined },
        announceOnMount: true,
      }),
    ).toBeUndefined();
    expect(
      nextAnnouncement({
        previous: { message: "正解", signal: 1 },
        current: { message: undefined, signal: 2 },
        announceOnMount: true,
      }),
    ).toBeUndefined();
  });
});
