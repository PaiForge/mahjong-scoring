// @vitest-environment node
/**
 * 問題の公開 URL の発行と読み取りのうち、DB の結果に依らない分岐のテスト
 *
 * 行の結び方・一意制約・生成列は `permalink.integration.test.ts` が実 DB で確かめる。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createQueryChain } from "@/test/drizzle-mock";

const { mockInsert, mockSelect } = vi.hoisted(() => ({
  mockInsert: vi.fn(),
  mockSelect: vi.fn(),
}));

vi.mock("../db", async () => ({
  ...(await import("../db/schema")),
  db: { insert: mockInsert, select: mockSelect },
}));
vi.mock("../log-error", async () => await import("@/test/log-error-mock"));

import { logExternalError } from "../log-error";

import { findProblemByPublicId, issueProblemPermalink } from "./permalink";
import { meldedAgariRequest, parsedRequest } from "./test-requests";

const PUBLIC_ID = "0123456789abcdef";

beforeEach(() => {
  vi.clearAllMocks();
  mockInsert.mockReturnValue(createQueryChain([]));
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("findProblemByPublicId", () => {
  it.each(["", "0123456789ABCDEF", "0123", `${PUBLIC_ID}0`, "../admin"])(
    "形の違う ID（%j）は DB を読まずに undefined",
    async (value) => {
      expect(await findProblemByPublicId(value)).toBeUndefined();
      expect(mockSelect).not.toHaveBeenCalled();
    },
  );

  it("行が無ければ undefined", async () => {
    mockSelect.mockReturnValue(createQueryChain([]));

    expect(await findProblemByPublicId(PUBLIC_ID)).toBeUndefined();
  });

  it("現行の検証を通った盤面を返し、本日の問題でなければ日付は undefined", async () => {
    const request = parsedRequest(meldedAgariRequest());
    mockSelect.mockReturnValue(
      createQueryChain([{ ...request, dailyDay: null }]),
    );

    expect(await findProblemByPublicId(PUBLIC_ID)).toEqual({
      request,
      dailyDay: undefined,
    });
  });

  it("現行の検証を通らない行は undefined", async () => {
    mockSelect.mockReturnValue(
      createQueryChain([
        { ...meldedAgariRequest(), payload: { hand: null }, dailyDay: null },
      ]),
    );

    expect(await findProblemByPublicId(PUBLIC_ID)).toBeUndefined();
  });

  it("DB の失敗は、問題が無いことにせず投げる", async () => {
    mockSelect.mockImplementation(() => {
      throw new Error("down");
    });

    await expect(findProblemByPublicId(PUBLIC_ID)).rejects.toThrow("down");
  });
});

describe("issueProblemPermalink", () => {
  it("検証を通らない本文は保存せずに invalid", async () => {
    expect(await issueProblemPermalink({ kind: "agari-score" }, "web")).toEqual(
      { ok: false, error: "invalid" },
    );
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("DB の失敗は saveFailed で、ログには PostgreSQL のエラーコードだけを残す", async () => {
    // Drizzle は SQL のパラメータ（盤面）を含むメッセージで包む
    const failure = new Error("Failed query: insert ... params: {payload}", {
      cause: Object.assign(new Error("duplicate key"), { code: "23505" }),
    });
    mockInsert.mockImplementation(() => {
      throw failure;
    });

    expect(await issueProblemPermalink(meldedAgariRequest(), "web")).toEqual({
      ok: false,
      error: "saveFailed",
    });
    expect(logExternalError).toHaveBeenCalledExactlyOnceWith(
      "issueProblemPermalink",
      expect.any(String),
      "23505",
    );
  });
});
