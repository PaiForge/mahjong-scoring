import { describe, expect, it } from "vitest";

import {
  planLineupOf,
  planNoteKeysOf,
  planPurchaseSectionsOf,
} from "./plan-lineup";

describe("planLineupOf", () => {
  it("パスと買い切りの両方があれば both", () => {
    expect(
      planLineupOf([
        { key: "pass", productId: "p" },
        { key: "lifetime", productId: "l" },
      ]),
    ).toBe("both");
  });

  it("買い切りだけなら lifetimeOnly", () => {
    expect(planLineupOf([{ key: "lifetime", productId: "l" }])).toBe(
      "lifetimeOnly",
    );
  });

  it("販売していなければ both（従来の文言）", () => {
    expect(planLineupOf([])).toBe("both");
  });
});

describe("planPurchaseSectionsOf", () => {
  const offers = [{ key: "lifetime", productId: "l" }] as const;

  it.each([
    { kind: "pass", until: "2027-01-01T00:00:00.000Z" },
    { kind: "lifetime" },
    { kind: "granted" },
    { kind: "granted", until: "2027-01-01T00:00:00.000Z" },
  ] as const)("Pro が有効な間は購入の節をどれも出さない: %o", (status) => {
    expect(
      planPurchaseSectionsOf({ status, canPurchase: false, offers }),
    ).toEqual({ offers: "hidden", notes: false, restore: false });
  });

  it("無料で買える人にはすべて出す", () => {
    expect(
      planPurchaseSectionsOf({
        status: { kind: "free" },
        canPurchase: true,
        offers,
      }),
    ).toEqual({ offers: "buy", notes: true, restore: true });
  });

  it("無料でも買えない人には理由と復元だけを出す", () => {
    expect(
      planPurchaseSectionsOf({
        status: { kind: "free" },
        canPurchase: false,
        offers,
      }),
    ).toEqual({ offers: "blocked", notes: false, restore: true });
  });

  it("販売していなければ復元だけを出す", () => {
    expect(
      planPurchaseSectionsOf({
        status: { kind: "free" },
        canPurchase: true,
        offers: [],
      }),
    ).toEqual({ offers: "hidden", notes: false, restore: true });
  });
});

describe("planNoteKeysOf", () => {
  it("買い切りだけのときはパスの項目を出さない", () => {
    const keys: readonly string[] = planNoteKeysOf("lifetimeOnly");
    expect(keys).not.toContain("pass");
    expect(keys).not.toContain("noAutoRenew");
    expect(keys).toContain("noAutoRenewLifetimeOnly");
  });

  it("両方のときは従来の項目", () => {
    expect(planNoteKeysOf("both")).toEqual([
      "noAutoRenew",
      "pass",
      "snapshot",
      "noRefund",
      "deletion",
      "appleBilling",
    ]);
  });
});
