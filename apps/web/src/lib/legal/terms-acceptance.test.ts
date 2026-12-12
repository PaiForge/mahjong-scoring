import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockSelect } = vi.hoisted(() => ({ mockSelect: vi.fn() }));

vi.mock("@/lib/db", async () => ({
  db: { select: mockSelect },
  termsAcceptances: (await import("@/lib/db/schema")).termsAcceptances,
}));

import { createQueryChain, type QueryChainMock } from "@/test/drizzle-mock";
import type { TransactionClient } from "@/lib/db";

import {
  CURRENT_TERMS_VERSION,
  TERMS_ACCEPTANCE_REQUIRED_ERROR,
} from "./terms";
import {
  hasAcceptedCurrentTerms,
  recordDeemedTermsAcceptance,
  recordTermsAcceptance,
  requireCurrentTermsAcceptance,
} from "./terms-acceptance";

const USER = "11111111-1111-4111-8111-111111111111";

/** `tx.insert()` のチェーンを持つトランザクションのモック */
function fakeTx(chain: QueryChainMock): TransactionClient {
  // テストコードでの型アサーションは規約上許容されている
  return { insert: vi.fn(() => chain) } as unknown as TransactionClient;
}

/** 次の `db.select()` が返す行 */
function selectReturns(rows: unknown[]): QueryChainMock {
  const chain = createQueryChain();
  chain.limit.mockResolvedValue(rows);
  mockSelect.mockReturnValue(chain);
  return chain;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("recordTermsAcceptance", () => {
  it("表示した版が現行版なら explicit で記録する（同じ版の 2 度目は衝突で捨てる）", async () => {
    const chain = createQueryChain();
    chain.onConflictDoNothing.mockResolvedValue(undefined);

    expect(
      await recordTermsAcceptance(
        fakeTx(chain),
        USER,
        CURRENT_TERMS_VERSION,
        "ios",
      ),
    ).toBe("recorded");
    expect(chain.values).toHaveBeenCalledWith({
      userId: USER,
      termsVersion: CURRENT_TERMS_VERSION,
      platform: "ios",
      method: "explicit",
    });
    expect(chain.onConflictDoNothing).toHaveBeenCalled();
  });

  it.each([["2000-01-01"], [undefined], [null], [20261212]])(
    "表示した版が現行版でなければ（%s）書かずに versionMismatch を返す",
    async (shown) => {
      const chain = createQueryChain();
      const tx = fakeTx(chain);

      expect(await recordTermsAcceptance(tx, USER, shown, "web")).toBe(
        "versionMismatch",
      );
      expect(tx.insert).not.toHaveBeenCalled();
    },
  );
});

describe("recordDeemedTermsAcceptance", () => {
  it("現行版への deemed を書き、申告の無い場所は推定せず null のまま書く", async () => {
    const chain = createQueryChain();
    chain.onConflictDoNothing.mockResolvedValue(undefined);

    await recordDeemedTermsAcceptance(fakeTx(chain), USER, null);

    expect(chain.values).toHaveBeenCalledWith({
      userId: USER,
      termsVersion: CURRENT_TERMS_VERSION,
      platform: null,
      method: "deemed",
    });
    expect(chain.onConflictDoNothing).toHaveBeenCalled();
  });
});

describe("hasAcceptedCurrentTerms", () => {
  it("現行版の行があれば true（明示・みなしを問わない）", async () => {
    selectReturns([{ userId: USER }]);
    expect(await hasAcceptedCurrentTerms(USER)).toBe(true);
  });

  it("現行版の行が無ければ false", async () => {
    selectReturns([]);
    expect(await hasAcceptedCurrentTerms(USER)).toBe(false);
  });
});

describe("requireCurrentTermsAcceptance", () => {
  it("現行版の行があれば通す（null）", async () => {
    selectReturns([{ userId: USER }]);
    expect(await requireCurrentTermsAcceptance(USER)).toBeNull();
  });

  it("現行版の行が無ければ理由を返して書き込みを断らせる", async () => {
    selectReturns([]);
    expect(await requireCurrentTermsAcceptance(USER)).toEqual({
      error: TERMS_ACCEPTANCE_REQUIRED_ERROR,
    });
  });
});
