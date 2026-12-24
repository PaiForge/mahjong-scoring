import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockWriteAsAccount, mockAfter } = vi.hoisted(() => ({
  mockWriteAsAccount: vi.fn(),
  mockAfter: vi.fn(),
}));

vi.mock("../users/account-write-lock", () => ({
  writeAsAccount: mockWriteAsAccount,
}));
vi.mock("next/server", () => ({ after: mockAfter }));
vi.mock("../log-error", async () => await import("@/test/log-error-mock"));

import { logExternalError } from "../log-error";

import {
  claimActivityDayWrite,
  recordActivityDay,
  resetActivityDayWritesForTest,
} from "./record";

/** JST の日時（`2026-11-20T23:59` のように書く） */
function jst(local: string): Date {
  return new Date(`${local}:00+09:00`);
}

/** `after()` に渡された処理を走らせる */
async function runScheduled(): Promise<void> {
  for (const [task] of mockAfter.mock.calls as [() => Promise<void>][]) {
    await task();
  }
}

beforeEach(() => {
  vi.clearAllMocks();
  resetActivityDayWritesForTest();
  mockWriteAsAccount.mockResolvedValue({ written: true, value: undefined });
});

describe("claimActivityDayWrite", () => {
  it("同じ人は同じ日に 1 回だけ通す", () => {
    expect(claimActivityDayWrite("user-1", "2026-11-20")).toBe(true);
    expect(claimActivityDayWrite("user-1", "2026-11-20")).toBe(false);
  });

  it("日付が変われば、また通す", () => {
    claimActivityDayWrite("user-1", "2026-11-20");
    expect(claimActivityDayWrite("user-1", "2026-11-21")).toBe(true);
  });

  it("別の人は別に数える", () => {
    claimActivityDayWrite("user-1", "2026-11-20");
    expect(claimActivityDayWrite("user-2", "2026-11-20")).toBe(true);
  });
});

describe("recordActivityDay", () => {
  it("応答の後に、退会と直列の書き込みで記録する", async () => {
    recordActivityDay("user-1", jst("2026-11-20T12:00"));

    expect(mockWriteAsAccount).not.toHaveBeenCalled();
    await runScheduled();
    expect(mockWriteAsAccount).toHaveBeenCalledTimes(1);
    expect(mockWriteAsAccount).toHaveBeenCalledWith(
      "user-1",
      expect.any(Function),
    );
  });

  it("同じ日の 2 回目の操作では書きに行かない", () => {
    recordActivityDay("user-1", jst("2026-11-20T00:00"));
    recordActivityDay("user-1", jst("2026-11-20T23:59"));

    expect(mockAfter).toHaveBeenCalledTimes(1);
  });

  it("日付は JST で切る（UTC では同じ日でも、JST の 0 時をまたげば別の日）", () => {
    recordActivityDay("user-1", jst("2026-11-20T23:59"));
    recordActivityDay("user-1", jst("2026-11-21T00:00"));

    expect(mockAfter).toHaveBeenCalledTimes(2);
  });

  it("書き込みに失敗したらログに残し、同じ日の次の操作で書き直す", async () => {
    mockWriteAsAccount.mockRejectedValueOnce(new Error("db down"));
    recordActivityDay("user-1", jst("2026-11-20T12:00"));
    await runScheduled();
    expect(logExternalError).toHaveBeenCalledTimes(1);

    recordActivityDay("user-1", jst("2026-11-20T12:01"));
    expect(mockAfter).toHaveBeenCalledTimes(2);
  });

  it("要求の外で呼ばれても投げない（元の操作を落とさない）", () => {
    mockAfter.mockImplementationOnce(() => {
      throw new Error("after() called outside a request scope");
    });

    expect(() =>
      recordActivityDay("user-1", jst("2026-11-20T12:00")),
    ).not.toThrow();
    expect(logExternalError).toHaveBeenCalledTimes(1);
  });
});
