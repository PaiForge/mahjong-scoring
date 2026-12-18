import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockGetAuthState,
  mockFetchChallengeAttempts,
  mockEnforceUserRateLimit,
} = vi.hoisted(() => ({
  mockGetAuthState: vi.fn(),
  mockEnforceUserRateLimit: vi.fn(),
  mockFetchChallengeAttempts: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ getAuthState: mockGetAuthState }));
vi.mock("@/lib/rate-limit-ip", () => ({
  enforceUserRateLimit: mockEnforceUserRateLimit,
}));
vi.mock("../_lib/queries", () => ({
  fetchChallengeAttempts: mockFetchChallengeAttempts,
}));

import { getChallengeAttempts } from "./get-challenge-attempts";

const BOARD = { menuType: "jantou_fu", variant: "default" } as const;
const RANGE = [
  new Date("2026-11-16T00:00:00Z"),
  new Date("2026-11-23T00:00:00Z"),
  new Date("2026-11-09T00:00:00Z"),
  new Date("2026-11-16T00:00:00Z"),
] as const;
const EMPTY = { ok: true, value: { current: [], previous: [] } };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mockGetAuthState.mockResolvedValue({
    kind: "signedIn",
    user: { id: "user-1" },
  });
  mockFetchChallengeAttempts.mockResolvedValue({ current: [], previous: [] });
});

describe("getChallengeAttempts", () => {
  it("本人の記録を、渡された土俵と期間で引く", async () => {
    const attempts = { current: [{ id: "a1" }], previous: [] };
    mockFetchChallengeAttempts.mockResolvedValue(attempts);

    expect(await getChallengeAttempts(BOARD, ...RANGE)).toEqual({
      ok: true,
      value: attempts,
    });
    expect(mockFetchChallengeAttempts).toHaveBeenCalledWith(
      "user-1",
      BOARD,
      ...RANGE,
    );
  });

  it("未ログインは空（事実として記録が無い）", async () => {
    mockGetAuthState.mockResolvedValue({ kind: "signedOut" });

    expect(await getChallengeAttempts(BOARD, ...RANGE)).toEqual(EMPTY);
    expect(mockFetchChallengeAttempts).not.toHaveBeenCalled();
  });

  it("マイレコードが扱わない土俵（昇級試験）は引かずに空", async () => {
    expect(
      await getChallengeAttempts(
        { menuType: "mangan_exam", variant: "default" } as never,
        ...RANGE,
      ),
    ).toEqual(EMPTY);
    expect(mockFetchChallengeAttempts).not.toHaveBeenCalled();
  });

  it.each([
    ["文字列の日付", ["2026-11-16", RANGE[1], RANGE[2], RANGE[3]]],
    ["不正な日付", [new Date("x"), RANGE[1], RANGE[2], RANGE[3]]],
    ["終わりが始まりより前", [RANGE[1], RANGE[0], RANGE[2], RANGE[3]]],
    [
      "月より長い期間",
      [new Date("2020-01-01T00:00:00Z"), RANGE[1], RANGE[2], RANGE[3]],
    ],
    [
      "前の期間だけ長い",
      [RANGE[0], RANGE[1], new Date("2020-01-01T00:00:00Z"), RANGE[3]],
    ],
  ])("期間の形が不正（%s）なら引かずに失敗を返す", async (_label, range) => {
    expect(
      await getChallengeAttempts(
        BOARD,
        ...(range as unknown as [Date, Date, Date, Date]),
      ),
    ).toEqual({ ok: false });
    expect(mockFetchChallengeAttempts).not.toHaveBeenCalled();
  });

  it("月の期間（31 日）は通す", async () => {
    await getChallengeAttempts(
      BOARD,
      new Date("2026-10-01T00:00:00Z"),
      new Date("2026-11-01T00:00:00Z"),
      new Date("2026-09-01T00:00:00Z"),
      new Date("2026-10-01T00:00:00Z"),
    );
    expect(mockFetchChallengeAttempts).toHaveBeenCalled();
  });

  it("アカウントの枠を超えたら引かずに失敗を返す", async () => {
    mockEnforceUserRateLimit.mockReturnValue({ error: "rateLimited" });

    expect(await getChallengeAttempts(BOARD, ...RANGE)).toEqual({ ok: false });
    expect(mockEnforceUserRateLimit).toHaveBeenCalledWith(
      "user-1",
      "readMobileRecords",
    );
    expect(mockFetchChallengeAttempts).not.toHaveBeenCalled();
  });

  // 空を返すと「この期間の記録が無い」と読まれ、記録が消えたように見える
  it("DB に届かなければ、空ではなく失敗を返す", async () => {
    mockFetchChallengeAttempts.mockRejectedValue(new Error("down"));

    expect(await getChallengeAttempts(BOARD, ...RANGE)).toEqual({ ok: false });
  });

  it("ログイン済みか確かめられなかったときも、空ではなく失敗を返す", async () => {
    mockGetAuthState.mockResolvedValue({ kind: "unknown" });

    expect(await getChallengeAttempts(BOARD, ...RANGE)).toEqual({ ok: false });
    expect(mockFetchChallengeAttempts).not.toHaveBeenCalled();
  });
});
